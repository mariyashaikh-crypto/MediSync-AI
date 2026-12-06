import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { FacilityCreatePayload, FacilitySummary } from '../types';

interface FacilityModalProps {
  isOpen: boolean;
  initialData?: FacilitySummary | null;
  onClose: () => void;
  onSubmit: (payload: FacilityCreatePayload, editId?: number) => Promise<void>;
}

const FACILITY_TYPES = [
  'Tertiary Care Hospital',
  'Regional Medical Center',
  'Community Health Clinic',
  'Specialty Care Center',
  'Emergency Trauma Center',
];

export function FacilityModal({ isOpen, initialData, onClose, onSubmit }: FacilityModalProps) {
  const [form, setForm] = useState<FacilityCreatePayload>({
    facility_code: '',
    name: '',
    location: '',
    facility_type: FACILITY_TYPES[0],
    contact_name: '',
    contact_phone: '',
    contact_email: '',
    bed_capacity: 150,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setForm({
        facility_code: initialData.facility_code,
        name: initialData.name,
        location: initialData.location,
        facility_type: initialData.facility_type,
        contact_name: initialData.contact_name,
        contact_phone: initialData.contact_phone,
        contact_email: initialData.contact_email,
        bed_capacity: initialData.bed_capacity,
      });
    } else {
      setForm({
        facility_code: '',
        name: '',
        location: '',
        facility_type: FACILITY_TYPES[0],
        contact_name: '',
        contact_phone: '',
        contact_email: '',
        bed_capacity: 150,
      });
    }
    setError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(form, initialData?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save facility.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-navy-900">
            {initialData ? 'Edit Healthcare Facility' : 'Add Healthcare Facility'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Facility ID / Code
              </label>
              <input
                type="text"
                required
                disabled={Boolean(initialData)}
                placeholder="FAC-D"
                value={form.facility_code}
                onChange={(e) => setForm({ ...form, facility_code: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Facility Type
              </label>
              <select
                value={form.facility_type}
                onChange={(e) => setForm({ ...form, facility_type: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {FACILITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Facility Name
            </label>
            <input
              type="text"
              required
              placeholder="Facility D - Westside Medical Center"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Location / Address
            </label>
            <input
              type="text"
              required
              placeholder="200 Westside Blvd, Metro District"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Pharmacy Lead / Contact
              </label>
              <input
                type="text"
                required
                placeholder="Dr. Sarah Jenkins"
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Bed Capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.bed_capacity}
                onChange={(e) => setForm({ ...form, bed_capacity: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Contact Phone
              </label>
              <input
                type="text"
                required
                placeholder="+1-555-204-1200"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Contact Email
              </label>
              <input
                type="email"
                required
                placeholder="pharmacy.d@medisync-health.org"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white hover:bg-navy-900 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : initialData ? 'Update Facility' : 'Create Facility'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
