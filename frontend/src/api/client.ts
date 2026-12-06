import type {
  AIInsight,
  BatchCreatePayload,
  BatchExpiryAnalysis,
  BatchUpdatePayload,
  ConsumptionRecord,
  DashboardOverview,
  FacilityCreatePayload,
  FacilityDetail,
  FacilitySummary,
  InventoryBatch,
  Medicine,
  MedicineCreatePayload,
  ProcurementRecommendation,
  ProcurementRecord,
  RedistributionOpportunity,
  StockoutAssessment,
  Supplier,
  TransferProposal,
  TransportationRoute,
} from '../types';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');
const API_BASE = RAW_API_BASE.endsWith('/api') ? RAW_API_BASE : `${RAW_API_BASE}/api`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody.detail === 'string') {
        message = errBody.detail;
      } else if (Array.isArray(errBody.detail)) {
        message = errBody.detail.map((d: { msg?: string }) => d.msg || 'Validation error').join(', ');
      }
    } catch {
      // Fallback to status text
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  // Dashboard
  getDashboardOverview: () => request<DashboardOverview>('/dashboard/overview'),

  // Facilities
  getFacilities: () => request<FacilitySummary[]>('/facilities'),
  getFacilityDetail: (id: number) => request<FacilityDetail>(`/facilities/${id}`),
  createFacility: (payload: FacilityCreatePayload) =>
    request<FacilitySummary>('/facilities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFacility: (id: number, payload: Partial<FacilityCreatePayload>) =>
    request<FacilitySummary>(`/facilities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Medicines
  getMedicines: (params?: { category?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.search) sp.set('search', params.search);
    const qs = sp.toString();
    return request<Medicine[]>(`/medicines${qs ? `?${qs}` : ''}`);
  },
  getCategories: () => request<string[]>('/medicines/categories'),
  createMedicine: (payload: MedicineCreatePayload) =>
    request<Medicine>('/medicines', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Inventory & Batches
  getBatches: (params?: {
    facility_id?: number;
    medicine_id?: number;
    category?: string;
    stock_status?: string;
    expiry_status?: string;
    search?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.facility_id) sp.set('facility_id', String(params.facility_id));
    if (params?.medicine_id) sp.set('medicine_id', String(params.medicine_id));
    if (params?.category) sp.set('category', params.category);
    if (params?.stock_status) sp.set('stock_status', params.stock_status);
    if (params?.expiry_status) sp.set('expiry_status', params.expiry_status);
    if (params?.search) sp.set('search', params.search);
    const qs = sp.toString();
    return request<InventoryBatch[]>(`/inventory/batches${qs ? `?${qs}` : ''}`);
  },
  createBatch: (payload: BatchCreatePayload) =>
    request<InventoryBatch>('/inventory/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBatch: (id: number, payload: BatchUpdatePayload) =>
    request<InventoryBatch>(`/inventory/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteBatch: (id: number) =>
    request<void>(`/inventory/batches/${id}`, {
      method: 'DELETE',
    }),

  // Consumption
  getConsumption: (params?: { facility_id?: number; medicine_id?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.facility_id) sp.set('facility_id', String(params.facility_id));
    if (params?.medicine_id) sp.set('medicine_id', String(params.medicine_id));
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request<ConsumptionRecord[]>(`/consumption${qs ? `?${qs}` : ''}`);
  },

  // Supply chain
  getSuppliers: () => request<Supplier[]>('/supply-chain/suppliers'),
  getRoutes: () => request<TransportationRoute[]>('/supply-chain/routes'),
  getTransfers: () => request<TransferProposal[]>('/supply-chain/transfers'),
  updateTransferStatus: (id: number, status: TransferProposal['status']) =>
    request<TransferProposal>(`/supply-chain/transfers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  createTransferProposal: (payload: {
    from_facility_id: number;
    to_facility_id: number;
    medicine_id: number;
    batch_id?: number | null;
    quantity: number;
    reason: string;
    estimated_transit_hours: number;
  }) =>
    request<TransferProposal>('/supply-chain/transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getProcurements: () => request<ProcurementRecord[]>('/supply-chain/procurements'),
  createProcurement: (payload: {
    facility_id: number;
    medicine_id: number;
    supplier_id: number;
    requested_quantity: number;
    notes?: string;
  }) =>
    request<ProcurementRecord>('/supply-chain/procurements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProcurementStatus: (id: number, status: ProcurementRecord['status']) =>
    request<ProcurementRecord>(`/supply-chain/procurements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Phase 2 Intelligence Engines
  getStockoutIntelligence: () => request<StockoutAssessment[]>('/intelligence/stockouts'),
  getExpiryIntelligence: () => request<BatchExpiryAnalysis[]>('/intelligence/expiry'),
  getRedistributionOpportunities: () =>
    request<RedistributionOpportunity[]>('/intelligence/redistribution/opportunities'),
  syncRedistributionProposals: () =>
    request<TransferProposal[]>('/intelligence/redistribution/sync', { method: 'POST' }),
  getProcurementIntelligence: () =>
    request<ProcurementRecommendation[]>('/intelligence/procurement'),
  getAiInsights: () => request<AIInsight[]>('/intelligence/insights'),
};
