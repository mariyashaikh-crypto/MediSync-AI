from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Suppliers ---
class SupplierBase(BaseModel):
    supplier_code: str = Field(..., min_length=2, max_length=20)
    name: str = Field(..., min_length=2, max_length=120)
    contact_email: str = Field(..., min_length=5, max_length=120)
    contact_phone: str = Field(..., min_length=5, max_length=40)
    lead_time_days: int = Field(..., ge=1, le=180)
    reliability_score: float = Field(95.0, ge=0, le=100)
    location: str = Field(..., min_length=2, max_length=150)


class SupplierCreate(SupplierBase):
    pass


class SupplierOut(SupplierBase):
    model_config = ConfigDict(from_attributes=True)
    id: int


# --- Facilities ---
class FacilityBase(BaseModel):
    facility_code: str = Field(..., min_length=2, max_length=20)
    name: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=200)
    facility_type: str = Field(..., min_length=2, max_length=60)
    contact_name: str = Field(..., min_length=2, max_length=100)
    contact_phone: str = Field(..., min_length=5, max_length=40)
    contact_email: str = Field(..., min_length=5, max_length=120)
    bed_capacity: int = Field(100, ge=1, le=5000)


class FacilityCreate(FacilityBase):
    pass


class FacilityUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=120)
    location: str | None = Field(None, min_length=2, max_length=200)
    facility_type: str | None = Field(None, min_length=2, max_length=60)
    contact_name: str | None = Field(None, min_length=2, max_length=100)
    contact_phone: str | None = Field(None, min_length=5, max_length=40)
    contact_email: str | None = Field(None, min_length=5, max_length=120)
    bed_capacity: int | None = Field(None, ge=1, le=5000)


class FacilitySummaryOut(FacilityBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
    total_stock: int = 0
    medicine_types_count: int = 0
    batch_count: int = 0
    critical_alerts_count: int = 0
    near_expiry_count: int = 0


# --- Medicines ---
class MedicineBase(BaseModel):
    medicine_code: str = Field(..., min_length=2, max_length=20)
    name: str = Field(..., min_length=2, max_length=120)
    generic_name: str = Field(..., min_length=2, max_length=120)
    category: str = Field(..., min_length=2, max_length=60)
    unit: str = Field("units", min_length=1, max_length=30)
    storage_temp: str = Field("15°C - 25°C (Room Temp)", min_length=2, max_length=60)
    default_min_stock: int = Field(25, ge=0)
    default_supplier_id: int = Field(..., ge=1)
    unit_cost: float = Field(10.0, ge=0)


class MedicineCreate(MedicineBase):
    pass


class MedicineUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=120)
    generic_name: str | None = Field(None, min_length=2, max_length=120)
    category: str | None = Field(None, min_length=2, max_length=60)
    unit: str | None = Field(None, min_length=1, max_length=30)
    storage_temp: str | None = Field(None, min_length=2, max_length=60)
    default_min_stock: int | None = Field(None, ge=0)
    default_supplier_id: int | None = Field(None, ge=1)
    unit_cost: float | None = Field(None, ge=0)


class MedicineOut(MedicineBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    supplier_name: str = ""
    total_stock: int = 0
    batch_count: int = 0


# --- Inventory Batches ---
class BatchBase(BaseModel):
    batch_code: str = Field(..., min_length=2, max_length=40)
    facility_id: int = Field(..., ge=1)
    medicine_id: int = Field(..., ge=1)
    supplier_id: int = Field(..., ge=1)
    available_quantity: int = Field(..., ge=0)
    min_stock_level: int = Field(..., ge=0)
    daily_consumption: float = Field(..., ge=0)
    expiry_date: date
    received_date: date
    procurement_lead_time_days: int = Field(..., ge=1, le=180)
    unit_cost: float = Field(10.0, ge=0)
    notes: str | None = None


class BatchCreate(BatchBase):
    pass


class BatchUpdate(BaseModel):
    available_quantity: int | None = Field(None, ge=0)
    min_stock_level: int | None = Field(None, ge=0)
    daily_consumption: float | None = Field(None, ge=0)
    expiry_date: date | None = None
    supplier_id: int | None = Field(None, ge=1)
    procurement_lead_time_days: int | None = Field(None, ge=1, le=180)
    unit_cost: float | None = Field(None, ge=0)
    notes: str | None = None


class BatchOut(BatchBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    updated_at: datetime
    facility_code: str = ""
    facility_name: str = ""
    medicine_code: str = ""
    medicine_name: str = ""
    category: str = ""
    unit: str = "units"
    supplier_name: str = ""
    days_until_expiry: int = 0
    days_of_supply: float | None = None
    stock_status: str = "healthy"
    expiry_status: str = "normal"


class FacilityDetailOut(FacilitySummaryOut):
    batches: list[BatchOut] = []


# --- Historical Consumption ---
class ConsumptionCreate(BaseModel):
    facility_id: int = Field(..., ge=1)
    medicine_id: int = Field(..., ge=1)
    consumption_date: date
    quantity_consumed: int = Field(..., ge=0)
    demand_pattern: str = Field("steady", min_length=2, max_length=40)


class ConsumptionOut(ConsumptionCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    facility_name: str = ""
    medicine_name: str = ""


# --- Transportation Routes ---
class RouteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    route_code: str
    from_facility_id: int
    to_facility_id: int
    from_facility_name: str = ""
    to_facility_name: str = ""
    distance_km: float
    estimated_transit_hours: float
    transport_mode: str
    cold_chain_capable: bool
    cost_per_trip: float
    is_active: bool


# --- Transfer Proposals ---
class TransferProposalCreate(BaseModel):
    from_facility_id: int = Field(..., ge=1)
    to_facility_id: int = Field(..., ge=1)
    medicine_id: int = Field(..., ge=1)
    batch_id: int | None = None
    quantity: int = Field(..., ge=1)
    reason: str = Field(..., min_length=3, max_length=255)
    estimated_transit_hours: float = Field(2.0, gt=0)


class TransferProposalStatusUpdate(BaseModel):
    status: Literal["pending", "approved", "in_transit", "completed", "rejected"]


class TransferProposalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    proposal_code: str
    from_facility_id: int
    to_facility_id: int
    from_facility_name: str = ""
    to_facility_name: str = ""
    medicine_id: int
    medicine_code: str = ""
    medicine_name: str = ""
    batch_id: int | None = None
    batch_code: str | None = None
    quantity: int
    status: str
    reason: str
    risk_reduction_summary: str | None = None
    priority_score: float = 0.0
    estimated_transit_hours: float
    created_at: datetime


# --- Procurement Records ---
class ProcurementCreate(BaseModel):
    facility_id: int = Field(..., ge=1)
    medicine_id: int = Field(..., ge=1)
    supplier_id: int = Field(..., ge=1)
    requested_quantity: int = Field(..., ge=1)
    notes: str | None = None


class ProcurementStatusUpdate(BaseModel):
    status: Literal["recommended", "ordered", "in_transit", "received", "cancelled"]


class ProcurementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    order_code: str
    facility_id: int
    facility_name: str = ""
    medicine_id: int
    medicine_code: str = ""
    medicine_name: str = ""
    supplier_id: int
    supplier_name: str = ""
    requested_quantity: int
    estimated_cost: float
    lead_time_days: int
    expected_delivery_date: date
    status: str
    notes: str | None = None
    created_at: datetime


# --- Dashboard Overview ---
class ConsumptionTrendPoint(BaseModel):
    date: str
    total_consumed: int
    avg_consumed: float


class FacilityDistributionPoint(BaseModel):
    facility_code: str
    facility_name: str
    total_stock: int
    critical_batches: int
    near_expiry_batches: int


class CategoryDistributionPoint(BaseModel):
    category: str
    total_stock: int
    medicine_count: int


class StockRiskSlice(BaseModel):
    status: str
    count: int
    color: str


class AlertItem(BaseModel):
    id: str
    severity: Literal["critical", "warning", "info"]
    category: str
    title: str
    description: str
    facility_name: str
    medicine_name: str


class RecommendedActionItem(BaseModel):
    id: str
    action_type: Literal["redistribution", "procurement", "expiry_mitigation"]
    priority: Literal["high", "medium", "low"]
    title: str
    summary: str
    target_page: str


class DashboardOverviewOut(BaseModel):
    total_facilities: int
    total_medicine_types: int
    total_available_stock: int
    critical_stock_alerts: int
    near_expiry_medicines: int
    pending_redistribution_proposals: int
    procurement_requirements: int
    consumption_trends: list[ConsumptionTrendPoint]
    facility_distribution: list[FacilityDistributionPoint]
    category_distribution: list[CategoryDistributionPoint]
    stock_risk_breakdown: list[StockRiskSlice]
    recent_alerts: list[AlertItem]
    recommended_actions: list[RecommendedActionItem]


# --- Phase 2 Intelligence Schemas ---
class StockoutAssessmentOut(BaseModel):
    facility_id: int
    facility_code: str
    facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    category: str
    unit: str
    storage_temp: str
    supplier_id: int
    supplier_name: str
    unit_cost: float
    usable_quantity: int
    expired_quantity: int
    min_stock_level: int
    safety_stock: int
    lead_time_days: int
    overall_avg_daily: float
    rolling_7d_avg: float
    rolling_14d_avg: float
    trend_slope: float
    trend_direction: str
    forecast_daily_demand: float
    forecast_method: str
    days_until_stockout: float
    predicted_stockout_date: str | None
    stockout_before_replenishment: bool
    risk_level: str
    target_stock_level: int
    shortage_quantity: int
    explanation: str


class BatchExpiryAnalysisOut(BaseModel):
    batch_id: int
    batch_code: str
    facility_id: int
    facility_code: str
    facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    category: str
    unit: str
    available_quantity: int
    expiry_date: str
    days_remaining: int
    expiry_category: str
    fefo_rank: int
    forecast_daily_demand: float
    expected_consumption_before_expiry: float
    potential_wastage_units: int
    potential_wastage_value: float
    likely_to_expire_before_consumption: bool
    is_suitable_for_transfer: bool
    unsuitability_reason: str | None
    recommended_action: str


class RedistributionOpportunityOut(BaseModel):
    from_facility_id: int
    from_facility_code: str
    from_facility_name: str
    to_facility_id: int
    to_facility_code: str
    to_facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    unit: str
    batch_id: int
    batch_code: str
    batch_expiry_date: str
    batch_days_remaining: int
    recommended_quantity: int
    donor_available_stock: int
    donor_safety_stock: int
    donor_max_transferable: int
    recipient_available_stock: int
    recipient_shortage_qty: int
    recipient_risk_level: str
    route_code: str
    transport_mode: str
    estimated_transit_hours: float
    usable_days_after_delivery: float
    priority_score: float
    reason: str
    risk_reduction_summary: str
    already_proposed: bool


class ProcurementRecommendationOut(BaseModel):
    facility_id: int
    facility_code: str
    facility_name: str
    medicine_id: int
    medicine_code: str
    medicine_name: str
    unit: str
    supplier_id: int
    supplier_name: str
    lead_time_days: int
    usable_quantity: int
    forecast_daily_demand: float
    safety_stock: int
    reorder_point: int
    target_stock_level: int
    pending_incoming_orders: int
    approved_incoming_transfers: int
    resolvable_via_redistribution: int
    effective_stock: int
    recommended_purchase_qty: int
    estimated_cost: float
    suggested_procurement_date: str | None
    expected_delivery_date: str | None
    action_status: str
    explanation: str


class AIInsightOut(BaseModel):
    id: str
    insight_type: str
    severity: str
    title: str
    what_is_happening: str
    medicine_affected: str
    facility_affected: str
    why_occurring: str
    supporting_data: list[str]
    recommended_action: str
    expected_benefit: str
    assumptions_and_limitations: str

