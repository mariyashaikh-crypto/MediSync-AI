from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.helpers import serialize_batch
from app.models import HealthcareFacility, InventoryBatch, Medicine, Supplier
from app.schemas import BatchCreate, BatchOut, BatchUpdate

router = APIRouter(prefix="/api/inventory", tags=["Inventory & Batches"])


@router.get("/batches", response_model=list[BatchOut])
def list_batches(
    facility_id: int | None = Query(None),
    medicine_id: int | None = Query(None),
    category: str | None = Query(None),
    stock_status: str | None = Query(None),
    expiry_status: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(InventoryBatch).options(
        joinedload(InventoryBatch.facility),
        joinedload(InventoryBatch.medicine),
        joinedload(InventoryBatch.supplier),
    )

    if facility_id is not None:
        query = query.filter(InventoryBatch.facility_id == facility_id)
    if medicine_id is not None:
        query = query.filter(InventoryBatch.medicine_id == medicine_id)

    batches = query.order_by(InventoryBatch.expiry_date.asc(), InventoryBatch.id.asc()).all()
    results = [serialize_batch(b) for b in batches]

    if category:
        results = [r for r in results if r.category == category]
    if stock_status:
        results = [r for r in results if r.stock_status == stock_status]
    if expiry_status:
        results = [r for r in results if r.expiry_status == expiry_status]
    if search:
        s = search.lower()
        results = [
            r
            for r in results
            if s in r.batch_code.lower()
            or s in r.medicine_name.lower()
            or s in r.medicine_code.lower()
            or s in r.facility_name.lower()
            or s in r.supplier_name.lower()
        ]

    return results


@router.post("/batches", response_model=BatchOut, status_code=status.HTTP_201_CREATED)
def create_batch(payload: BatchCreate, db: Session = Depends(get_db)):
    if db.query(InventoryBatch).filter(InventoryBatch.batch_code == payload.batch_code).first():
        raise HTTPException(
            status_code=409,
            detail=f"Batch with code '{payload.batch_code}' already exists.",
        )
    if not db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.facility_id).first():
        raise HTTPException(status_code=404, detail="Facility not found.")
    if not db.query(Medicine).filter(Medicine.id == payload.medicine_id).first():
        raise HTTPException(status_code=404, detail="Medicine not found.")
    if not db.query(Supplier).filter(Supplier.id == payload.supplier_id).first():
        raise HTTPException(status_code=404, detail="Supplier not found.")
    if payload.expiry_date <= payload.received_date:
        raise HTTPException(
            status_code=400,
            detail="Expiry date must be after received date.",
        )

    batch = InventoryBatch(**payload.model_dump())
    db.add(batch)
    db.commit()
    db.refresh(batch)

    batch = (
        db.query(InventoryBatch)
        .options(
            joinedload(InventoryBatch.facility),
            joinedload(InventoryBatch.medicine),
            joinedload(InventoryBatch.supplier),
        )
        .filter(InventoryBatch.id == batch.id)
        .first()
    )
    return serialize_batch(batch)


@router.put("/batches/{batch_id}", response_model=BatchOut)
def update_batch(batch_id: int, payload: BatchUpdate, db: Session = Depends(get_db)):
    batch = (
        db.query(InventoryBatch)
        .options(
            joinedload(InventoryBatch.facility),
            joinedload(InventoryBatch.medicine),
            joinedload(InventoryBatch.supplier),
        )
        .filter(InventoryBatch.id == batch_id)
        .first()
    )
    if not batch:
        raise HTTPException(status_code=404, detail="Inventory batch not found.")

    data = payload.model_dump(exclude_unset=True)
    if "supplier_id" in data:
        if not db.query(Supplier).filter(Supplier.id == data["supplier_id"]).first():
            raise HTTPException(status_code=404, detail="Supplier not found.")
    if "expiry_date" in data and data["expiry_date"] <= batch.received_date:
        raise HTTPException(status_code=400, detail="Expiry date must be after received date.")

    for field, value in data.items():
        setattr(batch, field, value)

    db.commit()
    db.refresh(batch)
    batch = (
        db.query(InventoryBatch)
        .options(
            joinedload(InventoryBatch.facility),
            joinedload(InventoryBatch.medicine),
            joinedload(InventoryBatch.supplier),
        )
        .filter(InventoryBatch.id == batch.id)
        .first()
    )
    return serialize_batch(batch)


@router.delete("/batches/{batch_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_batch(batch_id: int, db: Session = Depends(get_db)):
    batch = db.query(InventoryBatch).filter(InventoryBatch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Inventory batch not found.")
    db.delete(batch)
    db.commit()
