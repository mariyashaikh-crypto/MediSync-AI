export type NavSectionId =
  | 'overview'
  | 'facilities'
  | 'inventory'
  | 'stockout'
  | 'expiry'
  | 'redistribution'
  | 'procurement'
  | 'ai-intelligence'
  | 'settings';

export interface Supplier {
  id: number;
  supplier_code: string;
  name: string;
  contact_email: string;
  contact_phone: string;
  lead_time_days: number;
  reliability_score: number;
  location: string;
}

export interface FacilitySummary {
  id: number;
  facility_code: string;
  name: string;
  location: string;
  facility_type: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  bed_capacity: number;
  created_at: string;
  total_stock: number;
  medicine_types_count: number;
  batch_count: number;
  critical_alerts_count: number;
  near_expiry_count: number;
}

export interface FacilityCreatePayload {
  facility_code: string;
  name: string;
  location: string;
  facility_type: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  bed_capacity: number;
}

export interface Medicine {
  id: number;
  medicine_code: string;
  name: string;
  generic_name: string;
  category: string;
  unit: string;
  storage_temp: string;
  default_min_stock: number;
  default_supplier_id: number;
  unit_cost: number;
  supplier_name: string;
  total_stock: number;
  batch_count: number;
}

export interface MedicineCreatePayload {
  medicine_code: string;
  name: string;
  generic_name: string;
  category: string;
  unit: string;
  storage_temp: string;
  default_min_stock: number;
  default_supplier_id: number;
  unit_cost: number;
}

export interface InventoryBatch {
  id: number;
  batch_code: string;
  facility_id: number;
  medicine_id: number;
  supplier_id: number;
  available_quantity: number;
  min_stock_level: number;
  daily_consumption: number;
  expiry_date: string;
  received_date: string;
  procurement_lead_time_days: number;
  unit_cost: number;
  notes?: string | null;
  updated_at: string;
  facility_code: string;
  facility_name: string;
  medicine_code: string;
  medicine_name: string;
  category: string;
  unit: string;
  supplier_name: string;
  days_until_expiry: number;
  days_of_supply: number | null;
  stock_status: 'critical' | 'low' | 'healthy' | 'surplus';
  expiry_status: 'expired' | 'critical_expiry' | 'near_expiry' | 'normal';
}

export interface BatchCreatePayload {
  batch_code: string;
  facility_id: number;
  medicine_id: number;
  supplier_id: number;
  available_quantity: number;
  min_stock_level: number;
  daily_consumption: number;
  expiry_date: string;
  received_date: string;
  procurement_lead_time_days: number;
  unit_cost: number;
  notes?: string;
}

export interface BatchUpdatePayload {
  available_quantity?: number;
  min_stock_level?: number;
  daily_consumption?: number;
  expiry_date?: string;
  supplier_id?: number;
  procurement_lead_time_days?: number;
  unit_cost?: number;
  notes?: string;
}

export interface FacilityDetail extends FacilitySummary {
  batches: InventoryBatch[];
}

export interface ConsumptionRecord {
  id: number;
  facility_id: number;
  medicine_id: number;
  consumption_date: string;
  quantity_consumed: number;
  demand_pattern: string;
  facility_name: string;
  medicine_name: string;
}

export interface TransportationRoute {
  id: number;
  route_code: string;
  from_facility_id: number;
  to_facility_id: number;
  from_facility_name: string;
  to_facility_name: string;
  distance_km: number;
  estimated_transit_hours: number;
  transport_mode: string;
  cold_chain_capable: boolean;
  cost_per_trip: number;
  is_active: boolean;
}

export interface TransferProposal {
  id: number;
  proposal_code: string;
  from_facility_id: number;
  to_facility_id: number;
  from_facility_name: string;
  to_facility_name: string;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  batch_id: number | null;
  batch_code: string | null;
  quantity: number;
  status: 'pending' | 'approved' | 'in_transit' | 'completed' | 'rejected';
  reason: string;
  risk_reduction_summary?: string | null;
  priority_score: number;
  estimated_transit_hours: number;
  created_at: string;
}

export interface ProcurementRecord {
  id: number;
  order_code: string;
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  supplier_id: number;
  supplier_name: string;
  requested_quantity: number;
  estimated_cost: number;
  lead_time_days: number;
  expected_delivery_date: string;
  status: 'recommended' | 'ordered' | 'in_transit' | 'received' | 'cancelled';
  notes?: string | null;
  created_at: string;
}

export interface DashboardOverview {
  total_facilities: number;
  total_medicine_types: number;
  total_available_stock: number;
  critical_stock_alerts: number;
  near_expiry_medicines: number;
  pending_redistribution_proposals: number;
  procurement_requirements: number;
  consumption_trends: Array<{
    date: string;
    total_consumed: number;
    avg_consumed: number;
  }>;
  facility_distribution: Array<{
    facility_code: string;
    facility_name: string;
    total_stock: number;
    critical_batches: number;
    near_expiry_batches: number;
  }>;
  category_distribution: Array<{
    category: string;
    total_stock: number;
    medicine_count: number;
  }>;
  stock_risk_breakdown: Array<{
    status: string;
    count: number;
    color: string;
  }>;
  recent_alerts: Array<{
    id: string;
    severity: 'critical' | 'warning' | 'info';
    category: string;
    title: string;
    description: string;
    facility_name: string;
    medicine_name: string;
  }>;
  recommended_actions: Array<{
    id: string;
    action_type: 'redistribution' | 'procurement' | 'expiry_mitigation';
    priority: 'high' | 'medium' | 'low';
    title: string;
    summary: string;
    target_page: string;
  }>;
}

export interface StockoutAssessment {
  facility_id: number;
  facility_code: string;
  facility_name: string;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  category: string;
  unit: string;
  storage_temp: string;
  supplier_id: number;
  supplier_name: string;
  unit_cost: number;
  usable_quantity: number;
  expired_quantity: number;
  min_stock_level: number;
  safety_stock: number;
  lead_time_days: number;
  overall_avg_daily: number;
  rolling_7d_avg: number;
  rolling_14d_avg: number;
  trend_slope: number;
  trend_direction: 'increasing' | 'decreasing' | 'stable';
  forecast_daily_demand: number;
  forecast_method: string;
  days_until_stockout: number;
  predicted_stockout_date: string | null;
  stockout_before_replenishment: boolean;
  risk_level: 'Critical' | 'High' | 'Medium' | 'Low';
  target_stock_level: number;
  shortage_quantity: number;
  explanation: string;
}

export interface BatchExpiryAnalysis {
  batch_id: number;
  batch_code: string;
  facility_id: number;
  facility_code: string;
  facility_name: string;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  category: string;
  unit: string;
  available_quantity: number;
  expiry_date: string;
  days_remaining: number;
  expiry_category: string;
  fefo_rank: number;
  forecast_daily_demand: number;
  expected_consumption_before_expiry: number;
  potential_wastage_units: number;
  potential_wastage_value: number;
  likely_to_expire_before_consumption: boolean;
  is_suitable_for_transfer: boolean;
  unsuitability_reason: string | null;
  recommended_action: string;
}

export interface RedistributionOpportunity {
  from_facility_id: number;
  from_facility_code: string;
  from_facility_name: string;
  to_facility_id: number;
  to_facility_code: string;
  to_facility_name: string;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  unit: string;
  batch_id: number;
  batch_code: string;
  batch_expiry_date: string;
  batch_days_remaining: number;
  recommended_quantity: number;
  donor_available_stock: number;
  donor_safety_stock: number;
  donor_max_transferable: number;
  recipient_available_stock: number;
  recipient_shortage_qty: number;
  recipient_risk_level: string;
  route_code: string;
  transport_mode: string;
  estimated_transit_hours: number;
  usable_days_after_delivery: number;
  priority_score: number;
  reason: string;
  risk_reduction_summary: string;
  already_proposed: boolean;
}

export interface ProcurementRecommendation {
  facility_id: number;
  facility_code: string;
  facility_name: string;
  medicine_id: number;
  medicine_code: string;
  medicine_name: string;
  unit: string;
  supplier_id: number;
  supplier_name: string;
  lead_time_days: number;
  usable_quantity: number;
  forecast_daily_demand: number;
  safety_stock: number;
  reorder_point: number;
  target_stock_level: number;
  pending_incoming_orders: number;
  approved_incoming_transfers: number;
  resolvable_via_redistribution: number;
  effective_stock: number;
  recommended_purchase_qty: number;
  estimated_cost: number;
  suggested_procurement_date: string | null;
  expected_delivery_date: string | null;
  action_status: 'Urgent Reorder' | 'Reorder Recommended' | 'Covered by Redistribution' | 'Adequate';
  explanation: string;
}

export interface AIInsight {
  id: string;
  insight_type: 'stockout' | 'expiry' | 'redistribution' | 'procurement';
  severity: 'Critical' | 'High' | 'Medium' | 'Info';
  title: string;
  what_is_happening: string;
  medicine_affected: string;
  facility_affected: string;
  why_occurring: string;
  supporting_data: string[];
  recommended_action: string;
  expected_benefit: string;
  assumptions_and_limitations: string;
}
