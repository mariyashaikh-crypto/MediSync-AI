from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.helpers import (
    serialize_procurement,
    serialize_route,
    serialize_transfer_proposal,
)
from app.models import (
    HealthcareFacility,
    InventoryBatch,
    Medicine,
    ProcurementRecord,
    Supplier,
    TransferProposal,
    TransportationRoute,
)
from app.schemas import (
    ProcurementCreate,
    ProcurementOut,
    ProcurementStatusUpdate,
    RouteOut,
    SupplierOut,
    TransferProposalCreate,
    TransferProposalOut,
    TransferProposalStatusUpdate,
)

router = APIRouter(prefix="/api/supply-chain", tags=["Supply Chain & Logistics"])


@router.get("/suppliers", response_model=list[SupplierOut])
def list_suppliers(db: Session = Depends(get_db)):
    return db.query(Supplier).order_by(Supplier.supplier_code).all()


@router.get("/routes", response_model=list[RouteOut])
def list_routes(db: Session = Depends(get_db)):
    routes = (
        db.query(TransportationRoute)
        .options(
            joinedload(TransportationRoute.from_facility),
            joinedload(TransportationRoute.to_facility),
        )
        .order_by(TransportationRoute.route_code)
        .all()
    )
    return [serialize_route(r) for r in routes]


@router.get("/transfers", response_model=list[TransferProposalOut])
def list_transfers(db: Session = Depends(get_db)):
    rows = (
        db.query(TransferProposal)
        .options(
            joinedload(TransferProposal.from_facility),
            joinedload(TransferProposal.to_facility),
            joinedload(TransferProposal.medicine),
            joinedload(TransferProposal.batch),
        )
        .order_by(TransferProposal.priority_score.desc(), TransferProposal.created_at.desc())
        .all()
    )
    return [serialize_transfer_proposal(r) for r in rows]


@router.post("/transfers", response_model=TransferProposalOut, status_code=status.HTTP_201_CREATED)
def create_transfer_proposal(payload: TransferProposalCreate, db: Session = Depends(get_db)):
    if payload.from_facility_id == payload.to_facility_id:
        raise HTTPException(status_code=400, detail="Source and destination facilities must differ.")
    if not db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.from_facility_id).first():
        raise HTTPException(status_code=404, detail="Source facility not found.")
    if not db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.to_facility_id).first():
        raise HTTPException(status_code=404, detail="Destination facility not found.")
    if not db.query(Medicine).filter(Medicine.id == payload.medicine_id).first():
        raise HTTPException(status_code=404, detail="Medicine not found.")

    dup = (
        db.query(TransferProposal)
        .filter(
            TransferProposal.from_facility_id == payload.from_facility_id,
            TransferProposal.to_facility_id == payload.to_facility_id,
            TransferProposal.medicine_id == payload.medicine_id,
            TransferProposal.status.in_(["pending", "approved", "in_transit"]),
        )
        .first()
    )
    if dup:
        raise HTTPException(
            status_code=409,
            detail=f"An active transfer proposal ({dup.proposal_code}) already exists for this route and medicine.",
        )

    if payload.batch_id is not None:
        batch = db.query(InventoryBatch).filter(InventoryBatch.id == payload.batch_id).first()
        if not batch:
            raise HTTPException(status_code=404, detail="Specified batch not found.")
        if batch.facility_id != payload.from_facility_id or batch.medicine_id != payload.medicine_id:
            raise HTTPException(
                status_code=400,
                detail="Specified batch does not belong to the selected source facility and medicine.",
            )
        if batch.expiry_date <= date.today():
            raise HTTPException(status_code=400, detail="Cannot propose transfer of an expired batch.")

    # Validate donor has sufficient usable stock above safety stock
    today = date.today()
    donor_batches = (
        db.query(InventoryBatch)
        .filter(
            InventoryBatch.facility_id == payload.from_facility_id,
            InventoryBatch.medicine_id == payload.medicine_id,
            InventoryBatch.expiry_date > today,
        )
        .all()
    )
    donor_usable = sum(b.available_quantity for b in donor_batches)
    donor_min = max((b.min_stock_level for b in donor_batches), default=0)
    donor_safety = max(1, int(donor_min * 0.5)) if donor_min > 0 else 0
    if donor_usable < payload.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient usable donor stock ({donor_usable} available vs {payload.quantity} requested).",
        )
    if donor_usable - payload.quantity < donor_safety:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Transfer violates donor safety stock ({donor_safety} units required; "
                f"max transferable is {max(0, donor_usable - donor_safety)})."
            ),
        )

    count = db.query(TransferProposal).count() + 1
    proposal = TransferProposal(
        proposal_code=f"TRF-2026-{count:03d}",
        **payload.model_dump(),
        status="pending",
    )
    db.add(proposal)
    db.commit()
    db.refresh(proposal)
    proposal = (
        db.query(TransferProposal)
        .options(
            joinedload(TransferProposal.from_facility),
            joinedload(TransferProposal.to_facility),
            joinedload(TransferProposal.medicine),
            joinedload(TransferProposal.batch),
        )
        .filter(TransferProposal.id == proposal.id)
        .first()
    )
    return serialize_transfer_proposal(proposal)


@router.patch("/transfers/{proposal_id}", response_model=TransferProposalOut)
def update_transfer_status(
    proposal_id: int,
    payload: TransferProposalStatusUpdate,
    db: Session = Depends(get_db),
):
    proposal = (
        db.query(TransferProposal)
        .options(
            joinedload(TransferProposal.from_facility),
            joinedload(TransferProposal.to_facility),
            joinedload(TransferProposal.medicine),
            joinedload(TransferProposal.batch),
        )
        .filter(TransferProposal.id == proposal_id)
        .first()
    )
    if not proposal:
        raise HTTPException(status_code=404, detail="Transfer proposal not found.")

    if proposal.status in ("completed", "rejected"):
        raise HTTPException(
            status_code=400,
            detail=f"Transfer {proposal.proposal_code} is already '{proposal.status}' and cannot be modified.",
        )

    valid_transitions = {
        "pending": {"approved", "rejected"},
        "approved": {"in_transit", "completed", "rejected"},
        "in_transit": {"completed", "rejected"},
    }
    new_status = payload.status
    if new_status not in valid_transitions.get(proposal.status, set()):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid transfer transition from '{proposal.status}' to '{new_status}'.",
        )

    # Execute atomic inventory movement when completing a simulated transfer
    if new_status == "completed":
        today = date.today()
        source_batch: InventoryBatch | None = None
        if proposal.batch_id is not None:
            source_batch = (
                db.query(InventoryBatch)
                .filter(InventoryBatch.id == proposal.batch_id)
                .first()
            )
        if source_batch is None:
            source_batch = (
                db.query(InventoryBatch)
                .filter(
                    InventoryBatch.facility_id == proposal.from_facility_id,
                    InventoryBatch.medicine_id == proposal.medicine_id,
                    InventoryBatch.expiry_date > today,
                    InventoryBatch.available_quantity >= proposal.quantity,
                )
                .order_by(InventoryBatch.expiry_date.asc())
                .first()
            )

        if not source_batch:
            raise HTTPException(
                status_code=400,
                detail="No eligible non-expired source batch found with sufficient quantity.",
            )
        if source_batch.expiry_date <= today:
            raise HTTPException(
                status_code=400,
                detail=f"Batch {source_batch.batch_code} is expired and cannot be transferred.",
            )
        if source_batch.available_quantity < proposal.quantity:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Insufficient quantity in batch {source_batch.batch_code}: "
                    f"available {source_batch.available_quantity}, requested {proposal.quantity}."
                ),
            )

        # 1. Deduct from donor batch
        source_batch.available_quantity -= proposal.quantity

        # 2. Credit recipient facility (update matching expiry batch or create transferred batch)
        recipient_existing = (
            db.query(InventoryBatch)
            .filter(
                InventoryBatch.facility_id == proposal.to_facility_id,
                InventoryBatch.medicine_id == proposal.medicine_id,
                InventoryBatch.expiry_date == source_batch.expiry_date,
            )
            .first()
        )
        if recipient_existing:
            recipient_existing.available_quantity += proposal.quantity
        else:
            # Inherit recipient facility's min_stock_level & daily_consumption if available
            ref_batch = (
                db.query(InventoryBatch)
                .filter(
                    InventoryBatch.facility_id == proposal.to_facility_id,
                    InventoryBatch.medicine_id == proposal.medicine_id,
                )
                .first()
            )
            med = db.query(Medicine).filter(Medicine.id == proposal.medicine_id).first()
            dest_min = ref_batch.min_stock_level if ref_batch else (med.default_min_stock if med else 25)
            dest_daily = ref_batch.daily_consumption if ref_batch else 2.0
            candidate_code = f"TRF-{proposal.proposal_code.split('-')[-1]}-{source_batch.batch_code}"
            if db.query(InventoryBatch).filter(InventoryBatch.batch_code == candidate_code).first():
                candidate_code = f"{candidate_code}-{proposal.id}"

            new_batch = InventoryBatch(
                batch_code=candidate_code,
                facility_id=proposal.to_facility_id,
                medicine_id=proposal.medicine_id,
                supplier_id=source_batch.supplier_id,
                available_quantity=proposal.quantity,
                min_stock_level=dest_min,
                daily_consumption=dest_daily,
                expiry_date=source_batch.expiry_date,
                received_date=today,
                procurement_lead_time_days=source_batch.procurement_lead_time_days,
                unit_cost=source_batch.unit_cost,
                notes=f"Transferred from {proposal.from_facility.facility_code} via {proposal.proposal_code}",
            )
            db.add(new_batch)

    proposal.status = new_status
    db.commit()
    db.refresh(proposal)
    return serialize_transfer_proposal(proposal)


@router.get("/procurements", response_model=list[ProcurementOut])
def list_procurements(db: Session = Depends(get_db)):
    rows = (
        db.query(ProcurementRecord)
        .options(
            joinedload(ProcurementRecord.facility),
            joinedload(ProcurementRecord.medicine),
            joinedload(ProcurementRecord.supplier),
        )
        .order_by(ProcurementRecord.created_at.desc())
        .all()
    )
    return [serialize_procurement(r) for r in rows]


@router.post("/procurements", response_model=ProcurementOut, status_code=status.HTTP_201_CREATED)
def create_procurement(payload: ProcurementCreate, db: Session = Depends(get_db)):
    fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.facility_id).first()
    if not fac:
        raise HTTPException(status_code=404, detail="Facility not found.")
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found.")
    sup = db.query(Supplier).filter(Supplier.id == payload.supplier_id).first()
    if not sup:
        raise HTTPException(status_code=404, detail="Supplier not found.")

    count = db.query(ProcurementRecord).count() + 101
    record = ProcurementRecord(
        order_code=f"PO-2026-{count:03d}",
        facility_id=fac.id,
        medicine_id=med.id,
        supplier_id=sup.id,
        requested_quantity=payload.requested_quantity,
        estimated_cost=round(payload.requested_quantity * med.unit_cost, 2),
        lead_time_days=sup.lead_time_days,
        expected_delivery_date=date.today() + timedelta(days=sup.lead_time_days),
        status="ordered",
        notes=payload.notes,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    record = (
        db.query(ProcurementRecord)
        .options(
            joinedload(ProcurementRecord.facility),
            joinedload(ProcurementRecord.medicine),
            joinedload(ProcurementRecord.supplier),
        )
        .filter(ProcurementRecord.id == record.id)
        .first()
    )
    return serialize_procurement(record)


@router.patch("/procurements/{procurement_id}", response_model=ProcurementOut)
def update_procurement_status(
    procurement_id: int,
    payload: ProcurementStatusUpdate,
    db: Session = Depends(get_db),
):
    record = (
        db.query(ProcurementRecord)
        .options(
            joinedload(ProcurementRecord.facility),
            joinedload(ProcurementRecord.medicine),
            joinedload(ProcurementRecord.supplier),
        )
        .filter(ProcurementRecord.id == procurement_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Procurement record not found.")

    if record.status in ("received", "cancelled"):
        raise HTTPException(
            status_code=400,
            detail=f"Procurement order {record.order_code} is already '{record.status}'.",
        )

    if payload.status == "received":
        today = date.today()
        ref_batch = (
            db.query(InventoryBatch)
            .filter(
                InventoryBatch.facility_id == record.facility_id,
                InventoryBatch.medicine_id == record.medicine_id,
            )
            .first()
        )
        med = record.medicine
        new_batch = InventoryBatch(
            batch_code=f"BAT-{record.order_code}",
            facility_id=record.facility_id,
            medicine_id=record.medicine_id,
            supplier_id=record.supplier_id,
            available_quantity=record.requested_quantity,
            min_stock_level=ref_batch.min_stock_level if ref_batch else med.default_min_stock,
            daily_consumption=ref_batch.daily_consumption if ref_batch else 2.5,
            expiry_date=today + timedelta(days=365),
            received_date=today,
            procurement_lead_time_days=record.lead_time_days,
            unit_cost=med.unit_cost,
            notes=f"Received via Purchase Order {record.order_code}",
        )
        db.add(new_batch)

    record.status = payload.status
    db.commit()
    db.refresh(record)
    return serialize_procurement(record)
