from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.helpers import serialize_batch, serialize_facility_summary
from app.models import HealthcareFacility, InventoryBatch
from app.schemas import FacilityCreate, FacilityDetailOut, FacilitySummaryOut, FacilityUpdate

router = APIRouter(prefix="/api/facilities", tags=["Healthcare Facilities"])


@router.get("", response_model=list[FacilitySummaryOut])
def list_facilities(db: Session = Depends(get_db)):
    facilities = (
        db.query(HealthcareFacility)
        .options(joinedload(HealthcareFacility.batches))
        .order_by(HealthcareFacility.facility_code)
        .all()
    )
    return [serialize_facility_summary(f) for f in facilities]


@router.post("", response_model=FacilitySummaryOut, status_code=status.HTTP_201_CREATED)
def create_facility(payload: FacilityCreate, db: Session = Depends(get_db)):
    existing = (
        db.query(HealthcareFacility)
        .filter(HealthcareFacility.facility_code == payload.facility_code)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Facility with code '{payload.facility_code}' already exists.",
        )

    facility = HealthcareFacility(**payload.model_dump())
    db.add(facility)
    db.commit()
    db.refresh(facility)
    return serialize_facility_summary(facility)


@router.get("/{facility_id}", response_model=FacilityDetailOut)
def get_facility_detail(facility_id: int, db: Session = Depends(get_db)):
    facility = (
        db.query(HealthcareFacility)
        .options(
            joinedload(HealthcareFacility.batches).joinedload(InventoryBatch.medicine),
            joinedload(HealthcareFacility.batches).joinedload(InventoryBatch.supplier),
            joinedload(HealthcareFacility.batches).joinedload(InventoryBatch.facility),
        )
        .filter(HealthcareFacility.id == facility_id)
        .first()
    )
    if not facility:
        raise HTTPException(status_code=404, detail="Healthcare facility not found.")

    summary = serialize_facility_summary(facility)
    batches_out = [
        serialize_batch(b)
        for b in sorted(facility.batches, key=lambda x: (x.expiry_date, x.medicine_id))
    ]
    return FacilityDetailOut(**summary.model_dump(), batches=batches_out)


@router.put("/{facility_id}", response_model=FacilitySummaryOut)
def update_facility(facility_id: int, payload: FacilityUpdate, db: Session = Depends(get_db)):
    facility = (
        db.query(HealthcareFacility)
        .options(joinedload(HealthcareFacility.batches))
        .filter(HealthcareFacility.id == facility_id)
        .first()
    )
    if not facility:
        raise HTTPException(status_code=404, detail="Healthcare facility not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(facility, field, value)

    db.commit()
    db.refresh(facility)
    return serialize_facility_summary(facility)


@router.delete("/{facility_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_facility(facility_id: int, db: Session = Depends(get_db)):
    facility = db.query(HealthcareFacility).filter(HealthcareFacility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Healthcare facility not found.")
    db.delete(facility)
    db.commit()
