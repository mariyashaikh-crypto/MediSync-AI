from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import HealthcareFacility, HistoricalConsumption, Medicine
from app.schemas import ConsumptionCreate, ConsumptionOut

router = APIRouter(prefix="/api/consumption", tags=["Historical Consumption"])


@router.get("", response_model=list[ConsumptionOut])
def list_consumption(
    facility_id: int | None = Query(None),
    medicine_id: int | None = Query(None),
    limit: int = Query(150, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    query = db.query(HistoricalConsumption).options(
        joinedload(HistoricalConsumption.facility),
        joinedload(HistoricalConsumption.medicine),
    )
    if facility_id is not None:
        query = query.filter(HistoricalConsumption.facility_id == facility_id)
    if medicine_id is not None:
        query = query.filter(HistoricalConsumption.medicine_id == medicine_id)

    rows = (
        query.order_by(HistoricalConsumption.consumption_date.desc())
        .limit(limit)
        .all()
    )
    return [
        ConsumptionOut(
            id=r.id,
            facility_id=r.facility_id,
            medicine_id=r.medicine_id,
            consumption_date=r.consumption_date,
            quantity_consumed=r.quantity_consumed,
            demand_pattern=r.demand_pattern,
            facility_name=r.facility.name if r.facility else "",
            medicine_name=r.medicine.name if r.medicine else "",
        )
        for r in rows
    ]


@router.post("", response_model=ConsumptionOut, status_code=status.HTTP_201_CREATED)
def record_consumption(payload: ConsumptionCreate, db: Session = Depends(get_db)):
    fac = db.query(HealthcareFacility).filter(HealthcareFacility.id == payload.facility_id).first()
    if not fac:
        raise HTTPException(status_code=404, detail="Facility not found.")
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    rec = HistoricalConsumption(**payload.model_dump())
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return ConsumptionOut(
        id=rec.id,
        facility_id=rec.facility_id,
        medicine_id=rec.medicine_id,
        consumption_date=rec.consumption_date,
        quantity_consumed=rec.quantity_consumed,
        demand_pattern=rec.demand_pattern,
        facility_name=fac.name,
        medicine_name=med.name,
    )
