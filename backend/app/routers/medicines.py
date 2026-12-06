from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.helpers import serialize_medicine
from app.models import Medicine, Supplier
from app.schemas import MedicineCreate, MedicineOut, MedicineUpdate

router = APIRouter(prefix="/api/medicines", tags=["Medicines"])


@router.get("", response_model=list[MedicineOut])
def list_medicines(
    category: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Medicine).options(
        joinedload(Medicine.default_supplier),
        joinedload(Medicine.batches),
    )
    if category:
        query = query.filter(Medicine.category == category)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            (Medicine.name.ilike(like_term))
            | (Medicine.medicine_code.ilike(like_term))
            | (Medicine.generic_name.ilike(like_term))
        )
    medicines = query.order_by(Medicine.medicine_code).all()
    return [serialize_medicine(m) for m in medicines]


@router.get("/categories", response_model=list[str])
def list_categories(db: Session = Depends(get_db)):
    rows = db.query(Medicine.category).distinct().order_by(Medicine.category).all()
    return [r[0] for r in rows]


@router.post("", response_model=MedicineOut, status_code=status.HTTP_201_CREATED)
def create_medicine(payload: MedicineCreate, db: Session = Depends(get_db)):
    if db.query(Medicine).filter(Medicine.medicine_code == payload.medicine_code).first():
        raise HTTPException(
            status_code=409,
            detail=f"Medicine with code '{payload.medicine_code}' already exists.",
        )
    if not db.query(Supplier).filter(Supplier.id == payload.default_supplier_id).first():
        raise HTTPException(status_code=404, detail="Default supplier not found.")

    med = Medicine(**payload.model_dump())
    db.add(med)
    db.commit()
    db.refresh(med)
    med = (
        db.query(Medicine)
        .options(joinedload(Medicine.default_supplier), joinedload(Medicine.batches))
        .filter(Medicine.id == med.id)
        .first()
    )
    return serialize_medicine(med)


@router.put("/{medicine_id}", response_model=MedicineOut)
def update_medicine(medicine_id: int, payload: MedicineUpdate, db: Session = Depends(get_db)):
    med = (
        db.query(Medicine)
        .options(joinedload(Medicine.default_supplier), joinedload(Medicine.batches))
        .filter(Medicine.id == medicine_id)
        .first()
    )
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    data = payload.model_dump(exclude_unset=True)
    if "default_supplier_id" in data:
        if not db.query(Supplier).filter(Supplier.id == data["default_supplier_id"]).first():
            raise HTTPException(status_code=404, detail="Default supplier not found.")

    for field, value in data.items():
        setattr(med, field, value)

    db.commit()
    db.refresh(med)
    return serialize_medicine(med)
