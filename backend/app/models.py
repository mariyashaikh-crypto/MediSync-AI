from datetime import date, datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class HealthcareFacility(Base):
    __tablename__ = "facilities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    facility_type: Mapped[str] = mapped_column(String(60), nullable=False)
    contact_name: Mapped[str] = mapped_column(String(100), nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(40), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(120), nullable=False)
    bed_capacity: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    batches: Mapped[list["InventoryBatch"]] = relationship(
        back_populates="facility", cascade="all, delete-orphan"
    )
    consumption_records: Mapped[list["HistoricalConsumption"]] = relationship(
        back_populates="facility", cascade="all, delete-orphan"
    )
    procurement_records: Mapped[list["ProcurementRecord"]] = relationship(
        back_populates="facility", cascade="all, delete-orphan"
    )


class Supplier(Base):
    __tablename__ = "suppliers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    supplier_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(120), nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(40), nullable=False)
    lead_time_days: Mapped[int] = mapped_column(Integer, nullable=False)
    reliability_score: Mapped[float] = mapped_column(Float, default=95.0, nullable=False)
    location: Mapped[str] = mapped_column(String(150), nullable=False)

    medicines: Mapped[list["Medicine"]] = relationship(back_populates="default_supplier")
    batches: Mapped[list["InventoryBatch"]] = relationship(back_populates="supplier")
    procurement_records: Mapped[list["ProcurementRecord"]] = relationship(back_populates="supplier")


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    medicine_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    generic_name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    unit: Mapped[str] = mapped_column(String(30), default="units", nullable=False)
    storage_temp: Mapped[str] = mapped_column(String(60), default="15°C - 25°C (Room Temp)", nullable=False)
    default_min_stock: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    default_supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"), nullable=False)
    unit_cost: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)

    default_supplier: Mapped["Supplier"] = relationship(back_populates="medicines")
    batches: Mapped[list["InventoryBatch"]] = relationship(
        back_populates="medicine", cascade="all, delete-orphan"
    )
    consumption_records: Mapped[list["HistoricalConsumption"]] = relationship(
        back_populates="medicine", cascade="all, delete-orphan"
    )


class InventoryBatch(Base):
    __tablename__ = "inventory_batches"
    __table_args__ = (
        CheckConstraint("available_quantity >= 0", name="ck_batch_qty_nonneg"),
        CheckConstraint("min_stock_level >= 0", name="ck_batch_min_nonneg"),
        CheckConstraint("daily_consumption >= 0", name="ck_batch_daily_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    batch_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"), nullable=False)
    available_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    min_stock_level: Mapped[int] = mapped_column(Integer, nullable=False)
    daily_consumption: Mapped[float] = mapped_column(Float, nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    received_date: Mapped[date] = mapped_column(Date, nullable=False)
    procurement_lead_time_days: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_cost: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    facility: Mapped["HealthcareFacility"] = relationship(back_populates="batches")
    medicine: Mapped["Medicine"] = relationship(back_populates="batches")
    supplier: Mapped["Supplier"] = relationship(back_populates="batches")


class HistoricalConsumption(Base):
    __tablename__ = "historical_consumption"
    __table_args__ = (
        CheckConstraint("quantity_consumed >= 0", name="ck_consumption_qty_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False, index=True)
    consumption_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    quantity_consumed: Mapped[int] = mapped_column(Integer, nullable=False)
    demand_pattern: Mapped[str] = mapped_column(String(40), default="steady", nullable=False)

    facility: Mapped["HealthcareFacility"] = relationship(back_populates="consumption_records")
    medicine: Mapped["Medicine"] = relationship(back_populates="consumption_records")


class TransportationRoute(Base):
    __tablename__ = "transportation_routes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    route_code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    from_facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    to_facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_transit_hours: Mapped[float] = mapped_column(Float, nullable=False)
    transport_mode: Mapped[str] = mapped_column(String(60), nullable=False)
    cold_chain_capable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    cost_per_trip: Mapped[float] = mapped_column(Float, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    from_facility: Mapped["HealthcareFacility"] = relationship(foreign_keys=[from_facility_id])
    to_facility: Mapped["HealthcareFacility"] = relationship(foreign_keys=[to_facility_id])


class TransferProposal(Base):
    __tablename__ = "transfer_proposals"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_transfer_qty_pos"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    proposal_code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    from_facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    to_facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    batch_id: Mapped[int | None] = mapped_column(ForeignKey("inventory_batches.id", ondelete="SET NULL"), nullable=True)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False, index=True)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    risk_reduction_summary: Mapped[str | None] = mapped_column(String(255), nullable=True)
    priority_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_transit_hours: Mapped[float] = mapped_column(Float, default=2.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    from_facility: Mapped["HealthcareFacility"] = relationship(foreign_keys=[from_facility_id])
    to_facility: Mapped["HealthcareFacility"] = relationship(foreign_keys=[to_facility_id])
    medicine: Mapped["Medicine"] = relationship()
    batch: Mapped["InventoryBatch | None"] = relationship()


class ProcurementRecord(Base):
    __tablename__ = "procurement_records"
    __table_args__ = (
        CheckConstraint("requested_quantity > 0", name="ck_procurement_qty_pos"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    order_code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    supplier_id: Mapped[int] = mapped_column(ForeignKey("suppliers.id"), nullable=False)
    requested_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_cost: Mapped[float] = mapped_column(Float, nullable=False)
    lead_time_days: Mapped[int] = mapped_column(Integer, nullable=False)
    expected_delivery_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="recommended", nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    facility: Mapped["HealthcareFacility"] = relationship(back_populates="procurement_records")
    medicine: Mapped["Medicine"] = relationship()
    supplier: Mapped["Supplier"] = relationship(back_populates="procurement_records")
