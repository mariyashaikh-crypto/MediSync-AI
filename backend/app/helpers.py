from datetime import date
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
    BatchOut,
    FacilitySummaryOut,
    MedicineOut,
    ProcurementOut,
    RouteOut,
    TransferProposalOut,
)


def compute_batch_status(batch: InventoryBatch, today: date | None = None) -> dict:
    ref_date = today or date.today()
    days_until_expiry = (batch.expiry_date - ref_date).days
    days_of_supply = (
        round(batch.available_quantity / batch.daily_consumption, 1)
        if batch.daily_consumption > 0
        else None
    )

    if batch.available_quantity <= max(1, int(batch.min_stock_level * 0.4)):
        stock_status = "critical"
    elif batch.available_quantity < batch.min_stock_level:
        stock_status = "low"
    elif batch.available_quantity >= batch.min_stock_level * 2.5:
        stock_status = "surplus"
    else:
        stock_status = "healthy"

    if days_until_expiry <= 0:
        expiry_status = "expired"
    elif days_until_expiry <= 30:
        expiry_status = "critical_expiry"
    elif days_until_expiry <= 60:
        expiry_status = "near_expiry"
    else:
        expiry_status = "normal"

    return {
        "days_until_expiry": days_until_expiry,
        "days_of_supply": days_of_supply,
        "stock_status": stock_status,
        "expiry_status": expiry_status,
    }


def serialize_batch(batch: InventoryBatch, today: date | None = None) -> BatchOut:
    status_info = compute_batch_status(batch, today)
    return BatchOut(
        id=batch.id,
        batch_code=batch.batch_code,
        facility_id=batch.facility_id,
        medicine_id=batch.medicine_id,
        supplier_id=batch.supplier_id,
        available_quantity=batch.available_quantity,
        min_stock_level=batch.min_stock_level,
        daily_consumption=batch.daily_consumption,
        expiry_date=batch.expiry_date,
        received_date=batch.received_date,
        procurement_lead_time_days=batch.procurement_lead_time_days,
        unit_cost=batch.unit_cost,
        notes=batch.notes,
        updated_at=batch.updated_at,
        facility_code=batch.facility.facility_code if batch.facility else "",
        facility_name=batch.facility.name if batch.facility else "",
        medicine_code=batch.medicine.medicine_code if batch.medicine else "",
        medicine_name=batch.medicine.name if batch.medicine else "",
        category=batch.medicine.category if batch.medicine else "",
        unit=batch.medicine.unit if batch.medicine else "units",
        supplier_name=batch.supplier.name if batch.supplier else "",
        **status_info,
    )


def serialize_facility_summary(facility: HealthcareFacility, today: date | None = None) -> FacilitySummaryOut:
    ref_date = today or date.today()
    batches = facility.batches or []

    # Aggregate medicine-level stock within facility for accurate critical counts
    med_totals: dict[int, tuple[int, int]] = {}
    near_expiry_count = 0
    for b in batches:
        qty, min_lvl = med_totals.get(b.medicine_id, (0, b.min_stock_level))
        med_totals[b.medicine_id] = (qty + b.available_quantity, max(min_lvl, b.min_stock_level))
        days_exp = (b.expiry_date - ref_date).days
        if days_exp <= 60 and b.available_quantity > 0:
            near_expiry_count += 1

    critical_alerts = sum(
        1 for qty, min_lvl in med_totals.values() if qty <= max(1, int(min_lvl * 0.5))
    )

    return FacilitySummaryOut(
        id=facility.id,
        facility_code=facility.facility_code,
        name=facility.name,
        location=facility.location,
        facility_type=facility.facility_type,
        contact_name=facility.contact_name,
        contact_phone=facility.contact_phone,
        contact_email=facility.contact_email,
        bed_capacity=facility.bed_capacity,
        created_at=facility.created_at,
        total_stock=sum(b.available_quantity for b in batches),
        medicine_types_count=len({b.medicine_id for b in batches}),
        batch_count=len(batches),
        critical_alerts_count=critical_alerts,
        near_expiry_count=near_expiry_count,
    )


def serialize_medicine(med: Medicine) -> MedicineOut:
    batches = med.batches or []
    return MedicineOut(
        id=med.id,
        medicine_code=med.medicine_code,
        name=med.name,
        generic_name=med.generic_name,
        category=med.category,
        unit=med.unit,
        storage_temp=med.storage_temp,
        default_min_stock=med.default_min_stock,
        default_supplier_id=med.default_supplier_id,
        unit_cost=med.unit_cost,
        supplier_name=med.default_supplier.name if med.default_supplier else "",
        total_stock=sum(b.available_quantity for b in batches),
        batch_count=len(batches),
    )


def serialize_route(route: TransportationRoute) -> RouteOut:
    return RouteOut(
        id=route.id,
        route_code=route.route_code,
        from_facility_id=route.from_facility_id,
        to_facility_id=route.to_facility_id,
        from_facility_name=route.from_facility.name if route.from_facility else "",
        to_facility_name=route.to_facility.name if route.to_facility else "",
        distance_km=route.distance_km,
        estimated_transit_hours=route.estimated_transit_hours,
        transport_mode=route.transport_mode,
        cold_chain_capable=route.cold_chain_capable,
        cost_per_trip=route.cost_per_trip,
        is_active=route.is_active,
    )


def serialize_transfer_proposal(tp: TransferProposal) -> TransferProposalOut:
    return TransferProposalOut(
        id=tp.id,
        proposal_code=tp.proposal_code,
        from_facility_id=tp.from_facility_id,
        to_facility_id=tp.to_facility_id,
        from_facility_name=tp.from_facility.name if tp.from_facility else "",
        to_facility_name=tp.to_facility.name if tp.to_facility else "",
        medicine_id=tp.medicine_id,
        medicine_code=tp.medicine.medicine_code if tp.medicine else "",
        medicine_name=tp.medicine.name if tp.medicine else "",
        batch_id=tp.batch_id,
        batch_code=tp.batch.batch_code if tp.batch else None,
        quantity=tp.quantity,
        status=tp.status,
        reason=tp.reason,
        risk_reduction_summary=tp.risk_reduction_summary,
        priority_score=tp.priority_score,
        estimated_transit_hours=tp.estimated_transit_hours,
        created_at=tp.created_at,
    )


def serialize_procurement(pr: ProcurementRecord) -> ProcurementOut:
    return ProcurementOut(
        id=pr.id,
        order_code=pr.order_code,
        facility_id=pr.facility_id,
        facility_name=pr.facility.name if pr.facility else "",
        medicine_id=pr.medicine_id,
        medicine_code=pr.medicine.medicine_code if pr.medicine else "",
        medicine_name=pr.medicine.name if pr.medicine else "",
        supplier_id=pr.supplier_id,
        supplier_name=pr.supplier.name if pr.supplier else "",
        requested_quantity=pr.requested_quantity,
        estimated_cost=pr.estimated_cost,
        lead_time_days=pr.lead_time_days,
        expected_delivery_date=pr.expected_delivery_date,
        status=pr.status,
        notes=pr.notes,
        created_at=pr.created_at,
    )
