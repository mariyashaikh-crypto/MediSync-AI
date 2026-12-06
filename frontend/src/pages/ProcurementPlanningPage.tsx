import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search, ShieldCheck, ShoppingCart, Truck } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import type {
  FacilitySummary,
  Medicine,
  ProcurementRecommendation,
  ProcurementRecord,
  Supplier,
} from '../types';

interface ProcurementPlanningPageProps {
  recommendations: ProcurementRecommendation[];
  procurements: ProcurementRecord[];
  suppliers: Supplier[];
  facilities: FacilitySummary[];
  medicines: Medicine[];
  onCreateProcurement: (payload: {
    facility_id: number;
    medicine_id: number;
    supplier_id: number;
    requested_quantity: number;
    notes?: string;
  }) => Promise<void>;
  onUpdateStatus: (id: number, status: ProcurementRecord['status']) => Promise<void>;
}

export function ProcurementPlanningPage({
  recommendations,
  procurements,
  suppliers,
  facilities,
  medicines,
  onCreateProcurement,
  onUpdateStatus,
}: ProcurementPlanningPageProps) {
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [facId, setFacId] = useState<number>(facilities[0]?.id || 1);
  const [medId, setMedId] = useState<number>(medicines[0]?.id || 1);
  const [supId, setSupId] = useState<number>(suppliers[0]?.id || 1);
  const [qty, setQty] = useState<number>(50);
  const [notes, setNotes] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [confirmReceivePo, setConfirmReceivePo] = useState<ProcurementRecord | null>(null);

  const filteredRecs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recommendations.filter((r) => {
      if (facilityFilter !== 'all' && String(r.facility_id) !== facilityFilter) return false;
      if (statusFilter !== 'all' && r.action_status !== statusFilter) return false;
      if (q) {
        return (
          r.medicine_name.toLowerCase().includes(q) ||
          r.medicine_code.toLowerCase().includes(q) ||
          r.facility_name.toLowerCase().includes(q) ||
          r.supplier_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [recommendations, search, facilityFilter, statusFilter]);

  const urgentCount = recommendations.filter((r) => r.action_status === 'Urgent Reorder').length;
  const reorderCount = recommendations.filter((r) => r.action_status === 'Reorder Recommended').length;
  const avoidedCount = recommendations.filter((r) => r.action_status === 'Covered by Redistribution').length;
  const totalEstimatedSpend = recommendations.reduce((sum, r) => sum + r.estimated_cost, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateProcurement({
      facility_id: facId,
      medicine_id: medId,
      supplier_id: supId,
      requested_quantity: qty,
      notes: notes || undefined,
    });
    setShowForm(false);
    setNotes('');
    setToast('Purchase order placed and subtracted from future net requirements.');
    setTimeout(() => setToast(null), 4000);
  };

  const handleQuickOrder = async (r: ProcurementRecommendation) => {
    await onCreateProcurement({
      facility_id: r.facility_id,
      medicine_id: r.medicine_id,
      supplier_id: r.supplier_id,
      requested_quantity: r.recommended_purchase_qty,
      notes: `Generated from AI Procurement Plan (ROP: ${r.reorder_point}, Target: ${r.target_stock_level})`,
    });
    setToast(`Created PO for ${r.recommended_purchase_qty} ${r.unit} of ${r.medicine_code} at ${r.facility_code}.`);
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Intelligent Procurement Planning</h2>
          <p className="text-sm text-slate-500">
            Net purchase recommendations factoring in forecast demand, safety stock, active POs, approved transfers, and safe redistribution.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          New Purchase Order
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
          {toast}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <div className="text-xs font-semibold uppercase text-red-700">Urgent Reorders</div>
          <p className="mt-2 text-2xl font-bold text-red-900">{urgentCount}</p>
          <p className="mt-0.5 text-xs text-red-700">Immediate PO recommended</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="text-xs font-semibold uppercase text-amber-700">Scheduled Reorders</div>
          <p className="mt-2 text-2xl font-bold text-amber-900">{reorderCount}</p>
          <p className="mt-0.5 text-xs text-amber-700">Replenishment cycle alerts</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-teal-700">
            <ShieldCheck className="h-4 w-4" />
            Avoided via Transfer
          </div>
          <p className="mt-2 text-2xl font-bold text-teal-900">{avoidedCount}</p>
          <p className="mt-0.5 text-xs text-teal-700">Resolved internally without new PO</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-500">Recommended Spend</div>
          <p className="mt-2 text-2xl font-bold text-navy-900">
            ${totalEstimatedSpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Net of transfers &amp; active POs</p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-teal-200 bg-white p-5 shadow-sm"
        >
          <h3 className="text-sm font-bold text-navy-900">Create Procurement Order</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Facility</label>
              <select
                value={facId}
                onChange={(e) => setFacId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Medicine</label>
              <select
                value={medId}
                onChange={(e) => setMedId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Supplier</label>
              <select
                value={supId}
                onChange={(e) => setSupId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.lead_time_days}d)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional purchase order notes"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900"
              >
                Create Order
              </button>
            </div>
          </div>
        </form>
      )}

      {/* AI Procurement Recommendations */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 lg:flex-row lg:items-center">
          <div>
            <h3 className="text-base font-semibold text-navy-900">
              AI Procurement Recommendations ({filteredRecs.length})
            </h3>
            <p className="text-xs text-slate-500">
              Automatically accounts for active POs, approved transfers, and pending safe redistribution
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg border border-slate-300 py-1 pl-8 pr-3 text-xs"
              />
            </div>
            <select
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            >
              <option value="all">All Facilities</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.facility_code}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="Urgent Reorder">Urgent Reorder</option>
              <option value="Reorder Recommended">Reorder Recommended</option>
              <option value="Covered by Redistribution">Covered by Transfer</option>
              <option value="Adequate">Adequate</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Facility &amp; Medicine</th>
                <th className="px-4 py-3 text-right">Effective / ROP</th>
                <th className="px-4 py-3 text-right">Transfer Cover</th>
                <th className="px-4 py-3 text-right">Rec. Order</th>
                <th className="px-4 py-3">Order By &rarr; ETA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Explanation</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-sm text-slate-500">
                    No procurement recommendations match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRecs.map((r) => (
                <tr key={`${r.facility_id}-${r.medicine_id}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-navy-50 px-1.5 py-0.5 text-[11px] font-bold text-navy-800">
                        {r.facility_code}
                      </span>
                      <span className="font-semibold text-slate-900">{r.medicine_name}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {r.supplier_name} ({r.lead_time_days}d lead) &bull; {r.forecast_daily_demand}/d
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs">
                    <span className="font-bold text-slate-900">{r.effective_stock}</span> /{' '}
                    <span className="text-slate-600">{r.reorder_point}</span>
                    {(r.pending_incoming_orders > 0 || r.approved_incoming_transfers > 0) && (
                      <div className="text-[10px] text-teal-700">
                        +{r.pending_incoming_orders} PO / +{r.approved_incoming_transfers} Trf
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-teal-700">
                    {r.resolvable_via_redistribution > 0 ? `+${r.resolvable_via_redistribution}` : '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {r.recommended_purchase_qty > 0 ? (
                      <div>
                        <span className="font-bold text-navy-900">
                          {r.recommended_purchase_qty} {r.unit}
                        </span>
                        <div className="text-[11px] text-slate-500">${r.estimated_cost.toFixed(2)}</div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">0</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                    {r.suggested_procurement_date ? (
                      <div>
                        <div className="font-semibold">{r.suggested_procurement_date}</div>
                        <div className="text-[11px] text-slate-500">ETA {r.expected_delivery_date}</div>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={r.action_status} />
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{r.explanation}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {r.recommended_purchase_qty > 0 && (
                      <button
                        type="button"
                        onClick={() => handleQuickOrder(r)}
                        className="rounded-lg bg-navy-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-navy-900"
                      >
                        Order PO
                      </button>
                    )}
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Purchase Orders Ledger */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
          <ShoppingCart className="h-5 w-5 text-navy-700" />
          <h3 className="text-base font-semibold text-navy-900">
            Purchase Orders Ledger ({procurements.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Est. Cost</th>
                <th className="px-4 py-3">Expected Delivery</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {procurements.map((pr) => (
                <tr key={pr.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-navy-800">{pr.order_code}</td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800">{pr.facility_name}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{pr.medicine_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {pr.supplier_name} ({pr.lead_time_days}d lead)
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {pr.requested_quantity}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">${pr.estimated_cost.toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{pr.expected_delivery_date}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={pr.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {pr.status === 'ordered' && (
                      <button
                        type="button"
                        onClick={() => setConfirmReceivePo(pr)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Received
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Suppliers Directory */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
          <Truck className="h-5 w-5 text-teal-600" />
          <h3 className="text-base font-semibold text-navy-900">Approved Pharmaceutical Suppliers</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          {suppliers.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-teal-700">{s.supplier_code}</span>
                <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-semibold text-navy-800">
                  {s.reliability_score}% Reliability
                </span>
              </div>
              <h4 className="mt-1 text-sm font-bold text-navy-900">{s.name}</h4>
              <p className="mt-0.5 text-xs text-slate-500">{s.location}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 text-xs text-slate-600">
                <span>
                  Lead Time: <strong className="text-slate-900">{s.lead_time_days} days</strong>
                </span>
                <span>{s.contact_email}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmReceivePo)}
        title={`Receive Purchase Order ${confirmReceivePo?.order_code || ''}`}
        message={`Confirm receipt of ${confirmReceivePo?.requested_quantity || 0} units of ${confirmReceivePo?.medicine_name || ''} at ${confirmReceivePo?.facility_name || ''}? A new inventory batch will be created and all forecasts will update.`}
        confirmLabel="Mark Received"
        tone="primary"
        onCancel={() => setConfirmReceivePo(null)}
        onConfirm={async () => {
          if (confirmReceivePo) {
            const po = confirmReceivePo;
            setConfirmReceivePo(null);
            await onUpdateStatus(po.id, 'received');
            setToast(`Order ${po.order_code} received into active inventory.`);
            setTimeout(() => setToast(null), 4000);
          }
        }}
      />
    </div>
  );
}
