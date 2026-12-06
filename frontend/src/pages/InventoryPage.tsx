import { useMemo, useState } from 'react';
import { Edit3, Filter, Plus, Search, Trash2 } from 'lucide-react';
import { BatchModal } from '../components/BatchModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MedicineModal } from '../components/MedicineModal';
import { StatusBadge } from '../components/StatusBadge';
import type {
  BatchCreatePayload,
  BatchUpdatePayload,
  FacilitySummary,
  InventoryBatch,
  Medicine,
  MedicineCreatePayload,
  Supplier,
} from '../types';

interface InventoryPageProps {
  batches: InventoryBatch[];
  medicines: Medicine[];
  facilities: FacilitySummary[];
  suppliers: Supplier[];
  categories: string[];
  onCreateBatch: (payload: BatchCreatePayload) => Promise<void>;
  onUpdateBatch: (id: number, payload: BatchUpdatePayload) => Promise<void>;
  onDeleteBatch: (id: number) => Promise<void>;
  onCreateMedicine: (payload: MedicineCreatePayload) => Promise<void>;
}

export function InventoryPage({
  batches,
  medicines,
  facilities,
  suppliers,
  categories,
  onCreateBatch,
  onUpdateBatch,
  onDeleteBatch,
  onCreateMedicine,
}: InventoryPageProps) {
  const [activeTab, setActiveTab] = useState<'batches' | 'catalog'>('batches');
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<InventoryBatch | null>(null);
  const [medModalOpen, setMedModalOpen] = useState(false);
  const [confirmDeleteBatch, setConfirmDeleteBatch] = useState<InventoryBatch | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (facilityFilter !== 'all' && String(b.facility_id) !== facilityFilter) return false;
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && b.stock_status !== statusFilter) return false;
      if (q) {
        return (
          b.batch_code.toLowerCase().includes(q) ||
          b.medicine_name.toLowerCase().includes(q) ||
          b.medicine_code.toLowerCase().includes(q) ||
          b.facility_name.toLowerCase().includes(q) ||
          b.supplier_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [batches, search, facilityFilter, categoryFilter, statusFilter]);

  const filteredMedicines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (q) {
        return (
          m.medicine_code.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          m.generic_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [medicines, search, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Medicine Inventory &amp; Batch Control</h2>
          <p className="text-sm text-slate-500">
            Track individual medicine batches, stock thresholds, suppliers, lead times, and expiry dates.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setMedModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-navy-200 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50"
          >
            <Plus className="h-4 w-4" />
            New Medicine
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingBatch(null);
              setBatchModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Add Batch
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
          {toast}
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Tabs */}
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('batches')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'batches'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Batch Inventory ({batches.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'catalog'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Medicine Catalog ({medicines.length})
            </button>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search medicine, batch, supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {activeTab === 'batches' && (
              <div className="flex items-center gap-1.5">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={facilityFilter}
                  onChange={(e) => setFacilityFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:border-teal-500 focus:outline-none"
                >
                  <option value="all">All Facilities</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.facility_code}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {activeTab === 'batches' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:border-teal-500 focus:outline-none"
              >
                <option value="all">All Stock Status</option>
                <option value="critical">Critical</option>
                <option value="low">Low Stock</option>
                <option value="healthy">Healthy</option>
                <option value="surplus">Surplus</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Tables */}
      {activeTab === 'batches' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Medicine ID &amp; Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3">Batch ID</th>
                  <th className="px-4 py-3 text-right">Available Qty</th>
                  <th className="px-4 py-3 text-right">Min Level</th>
                  <th className="px-4 py-3 text-right">Daily Usage</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Supplier &amp; Lead Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-6 py-10 text-center text-sm text-slate-500">
                      No inventory batches match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-navy-900">{b.medicine_name}</div>
                        <div className="font-mono text-xs text-slate-500">{b.medicine_code}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{b.category}</td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-800">
                          {b.facility_code}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-700">
                        {b.batch_code}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                        {b.available_quantity} <span className="text-xs font-normal text-slate-500">{b.unit}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                        {b.min_stock_level}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                        {b.daily_consumption}/d
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="text-xs font-medium text-slate-800">{b.expiry_date}</div>
                        <div className="mt-0.5">
                          <StatusBadge status={b.expiry_status} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-800">{b.supplier_name}</div>
                        <div className="text-[11px] text-slate-500">
                          Lead time: {b.procurement_lead_time_days} days
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={b.stock_status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBatch(b);
                              setBatchModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-navy-800"
                            title="Edit batch"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBatch(b)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            title="Delete batch"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Medicine ID</th>
                  <th className="px-4 py-3">Name &amp; Generic</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Storage</th>
                  <th className="px-4 py-3">Default Supplier</th>
                  <th className="px-4 py-3 text-right">Default Min</th>
                  <th className="px-4 py-3 text-right">Unit Cost</th>
                  <th className="px-4 py-3 text-right">Network Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-navy-800">
                      {m.medicine_code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">{m.generic_name}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{m.category}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{m.storage_temp}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{m.supplier_name}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                      {m.default_min_stock} {m.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                      ${m.unit_cost.toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-navy-900">
                      {m.total_stock} {m.unit} ({m.batch_count} batches)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BatchModal
        isOpen={batchModalOpen}
        initialBatch={editingBatch}
        facilities={facilities}
        medicines={medicines}
        suppliers={suppliers}
        onClose={() => setBatchModalOpen(false)}
        onCreate={async (p) => {
          await onCreateBatch(p);
          showToast(`Batch ${p.batch_code} added and intelligence engines updated.`);
        }}
        onUpdate={async (id, p) => {
          await onUpdateBatch(id, p);
          showToast('Batch updated and intelligence predictions recalculated.');
        }}
      />

      <MedicineModal
        isOpen={medModalOpen}
        suppliers={suppliers}
        onClose={() => setMedModalOpen(false)}
        onSubmit={async (p) => {
          await onCreateMedicine(p);
          showToast(`Medicine ${p.medicine_code} registered in catalog.`);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteBatch)}
        title="Delete Inventory Batch"
        message={`Are you sure you want to delete batch ${confirmDeleteBatch?.batch_code || ''} (${confirmDeleteBatch?.available_quantity || 0} units)? All stockout, expiry, and procurement metrics will recalculate immediately.`}
        confirmLabel="Delete Batch"
        tone="danger"
        onCancel={() => setConfirmDeleteBatch(null)}
        onConfirm={async () => {
          if (confirmDeleteBatch) {
            const code = confirmDeleteBatch.batch_code;
            await onDeleteBatch(confirmDeleteBatch.id);
            setConfirmDeleteBatch(null);
            showToast(`Batch ${code} deleted.`);
          }
        }}
      />
    </div>
  );
}
