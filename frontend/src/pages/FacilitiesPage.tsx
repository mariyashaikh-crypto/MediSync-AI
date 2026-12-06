import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Clock,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Plus,
  User,
} from 'lucide-react';
import { FacilityModal } from '../components/FacilityModal';
import type { FacilityCreatePayload, FacilitySummary } from '../types';

interface FacilitiesPageProps {
  facilities: FacilitySummary[];
  onViewFacility: (facilityId: number) => void;
  onCreateFacility: (payload: FacilityCreatePayload) => Promise<void>;
  onUpdateFacility: (id: number, payload: Partial<FacilityCreatePayload>) => Promise<void>;
}

export function FacilitiesPage({
  facilities,
  onViewFacility,
  onCreateFacility,
  onUpdateFacility,
}: FacilitiesPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFacility, setEditingFacility] = useState<FacilitySummary | null>(null);

  const handleOpenCreate = () => {
    setEditingFacility(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (e: React.MouseEvent, fac: FacilitySummary) => {
    e.stopPropagation();
    setEditingFacility(fac);
    setModalOpen(true);
  };

  const handleSave = async (payload: FacilityCreatePayload, editId?: number) => {
    if (editId) {
      await onUpdateFacility(editId, payload);
    } else {
      await onCreateFacility(payload);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Healthcare Facilities Network</h2>
          <p className="text-sm text-slate-500">
            Manage hospital pharmacies, clinics, capacity profiles, and facility-level inventories.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-navy-900"
        >
          <Plus className="h-4 w-4" />
          Add Facility
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {facilities.map((fac) => (
          <div
            key={fac.id}
            onClick={() => onViewFacility(fac.id)}
            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
          >
            <div>
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700 ring-1 ring-navy-100">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700 ring-1 ring-teal-200">
                        {fac.facility_code}
                      </span>
                      <span className="text-xs text-slate-500">{fac.bed_capacity} beds</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-navy-900 group-hover:text-teal-700">
                      {fac.name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleOpenEdit(e, fac)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-700"
                  title="Edit facility"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {fac.facility_type}
              </div>

              {/* Contact & Location */}
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                  <span className="truncate">{fac.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                  <span>{fac.contact_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                  <span>{fac.contact_phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                  <span className="truncate">{fac.contact_email}</span>
                </div>
              </div>
            </div>

            {/* Inventory Summary */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[11px] text-slate-500">Total Units</p>
                  <p className="text-base font-bold text-navy-900">{fac.total_stock}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[11px] text-slate-500">Medicines</p>
                  <p className="text-base font-bold text-navy-900">{fac.medicine_types_count}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[11px] text-slate-500">Batches</p>
                  <p className="text-base font-bold text-navy-900">{fac.batch_count}</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      fac.critical_alerts_count > 0 ? 'text-red-600' : 'text-slate-500'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {fac.critical_alerts_count} Critical
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      fac.near_expiry_count > 0 ? 'text-amber-600' : 'text-slate-500'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {fac.near_expiry_count} Near Expiry
                  </span>
                </div>
                <span className="font-semibold text-teal-700 group-hover:underline">
                  Inspect &rarr;
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <FacilityModal
        isOpen={modalOpen}
        initialData={editingFacility}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </div>
  );
}
