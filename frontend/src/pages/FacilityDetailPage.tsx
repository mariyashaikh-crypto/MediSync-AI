import { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Plus,
  User,
} from 'lucide-react';
import { BatchModal } from '../components/BatchModal';
import { StatusBadge } from '../components/StatusBadge';
import type {
  BatchCreatePayload,
  BatchUpdatePayload,
  FacilityDetail,
  FacilitySummary,
  InventoryBatch,
  Medicine,
  Supplier,
} from '../types';

interface FacilityDetailPageProps {
  facility: FacilityDetail | null;
  loading: boolean;
  facilities: FacilitySummary[];
  medicines: Medicine[];
  suppliers: Supplier[];
  onBack: () => void;
  onCreateBatch: (payload: BatchCreatePayload) => Promise<void>;
  onUpdateBatch: (id: number, payload: BatchUpdatePayload) => Promise<void>;
}

export function FacilityDetailPage({
  facility,
  loading,
  facilities,
  medicines,
  suppliers,
  onBack,
  onCreateBatch,
  onUpdateBatch,
}: FacilityDetailPageProps) {
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<InventoryBatch | null>(null);

  if (loading || !facility) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Facilities
        </button>

        <button
          type="button"
          onClick={() => {
            setEditingBatch(null);
            setBatchModalOpen(true);
          }}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add Inventory Batch
        </button>
      </div>

      {/* Facility Info Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-teal-400">
              <Building2 className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700 ring-1 ring-teal-200">
                  {facility.facility_code}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {facility.facility_type}
                </span>
                <span className="text-xs text-slate-500">{facility.bed_capacity} beds</span>
              </div>
              <h2 className="mt-1.5 text-xl font-bold text-navy-900">{facility.name}</h2>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-teal-600" />
                  {facility.location}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-teal-600" />
                  {facility.contact_name}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-teal-600" />
                  {facility.contact_phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-teal-600" />
                  {facility.contact_email}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
              <p className="text-[11px] font-medium uppercase text-slate-500">Total Stock</p>
              <p className="mt-1 text-xl font-bold text-navy-900">{facility.total_stock}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
              <p className="text-[11px] font-medium uppercase text-slate-500">Medicines</p>
              <p className="mt-1 text-xl font-bold text-navy-900">{facility.medicine_types_count}</p>
            </div>
            <div className="rounded-xl bg-red-50 px-4 py-3 text-center">
              <p className="text-[11px] font-medium uppercase text-red-600">Critical</p>
              <p className="mt-1 text-xl font-bold text-red-700">{facility.critical_alerts_count}</p>
            </div>
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-center">
              <p className="text-[11px] font-medium uppercase text-amber-600">Near Expiry</p>
              <p className="mt-1 text-xl font-bold text-amber-700">{facility.near_expiry_count}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Facility Inventory Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-semibold text-navy-900">
            Facility Medicine Inventory &amp; Batch Ledger ({facility.batches.length} batches)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Batch ID</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3 text-right">Min Stock</th>
                <th className="px-4 py-3 text-right">Daily Usage</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Stock Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facility.batches.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-navy-800">
                    {b.batch_code}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{b.medicine_name}</div>
                    <div className="text-xs text-slate-500">{b.medicine_code}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{b.category}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                    {b.available_quantity} {b.unit}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                    {b.min_stock_level}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                    {b.daily_consumption}/day
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="text-xs font-medium text-slate-800">{b.expiry_date}</div>
                    <div className="mt-0.5">
                      <StatusBadge status={b.expiry_status} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={b.stock_status} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBatch(b);
                        setBatchModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <BatchModal
        isOpen={batchModalOpen}
        initialBatch={editingBatch}
        facilities={facilities}
        medicines={medicines}
        suppliers={suppliers}
        defaultFacilityId={facility.id}
        onClose={() => setBatchModalOpen(false)}
        onCreate={onCreateBatch}
        onUpdate={onUpdateBatch}
      />
    </div>
  );
}
