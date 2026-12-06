import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  BatchCreatePayload,
  BatchUpdatePayload,
  FacilitySummary,
  InventoryBatch,
  Medicine,
  Supplier,
} from '../types';

interface BatchModalProps {
  isOpen: boolean;
  initialBatch?: InventoryBatch | null;
  facilities: FacilitySummary[];
  medicines: Medicine[];
  suppliers: Supplier[];
  defaultFacilityId?: number;
  onClose: () => void;
  onCreate: (payload: BatchCreatePayload) => Promise<void>;
  onUpdate: (id: number, payload: BatchUpdatePayload) => Promise<void>;
}

export function BatchModal({
  isOpen,
  initialBatch,
  facilities,
  medicines,
  suppliers,
  defaultFacilityId,
  onClose,
  onCreate,
  onUpdate,
}: BatchModalProps) {
  const todayStr = new Date().toISOString().split('T')[0];
  const defaultExpiry = new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0];

  const [batchCode, setBatchCode] = useState('');
  const [facilityId, setFacilityId] = useState<number>(defaultFacilityId || facilities[0]?.id || 1);
  const [medicineId, setMedicineId] = useState<number>(medicines[0]?.id || 1);
  const [supplierId, setSupplierId] = useState<number>(suppliers[0]?.id || 1);
  const [availableQty, setAvailableQty] = useState<number>(50);
  const [minStockLevel, setMinStockLevel] = useState<number>(25);
  const [dailyConsumption, setDailyConsumption] = useState<number>(2.5);
  const [expiryDate, setExpiryDate] = useState<string>(defaultExpiry);
  const [receivedDate, setReceivedDate] = useState<string>(todayStr);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(5);
  const [unitCost, setUnitCost] = useState<number>(20);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialBatch) {
      setBatchCode(initialBatch.batch_code);
      setFacilityId(initialBatch.facility_id);
      setMedicineId(initialBatch.medicine_id);
      setSupplierId(initialBatch.supplier_id);
      setAvailableQty(initialBatch.available_quantity);
      setMinStockLevel(initialBatch.min_stock_level);
      setDailyConsumption(initialBatch.daily_consumption);
      setExpiryDate(initialBatch.expiry_date);
      setReceivedDate(initialBatch.received_date);
      setLeadTimeDays(initialBatch.procurement_lead_time_days);
      setUnitCost(initialBatch.unit_cost);
      setNotes(initialBatch.notes || '');
    } else {
      const med = medicines[0];
      const sup = suppliers.find((s) => s.id === med?.default_supplier_id) || suppliers[0];
      setBatchCode(`BAT-${Math.floor(1000 + Math.random() * 9000)}`);
      setFacilityId(defaultFacilityId || facilities[0]?.id || 1);
      setMedicineId(med?.id || 1);
      setSupplierId(sup?.id || 1);
      setAvailableQty(50);
      setMinStockLevel(med?.default_min_stock || 25);
      setDailyConsumption(2.5);
      setExpiryDate(defaultExpiry);
      setReceivedDate(todayStr);
      setLeadTimeDays(sup?.lead_time_days || 5);
      setUnitCost(med?.unit_cost || 20);
      setNotes('');
    }
  }, [isOpen, initialBatch, facilities, medicines, suppliers, defaultFacilityId]);

  if (!isOpen) return null;

  const handleMedicineChange = (newMedId: number) => {
    setMedicineId(newMedId);
    const med = medicines.find((m) => m.id === newMedId);
    if (med && !initialBatch) {
      setMinStockLevel(med.default_min_stock);
      setUnitCost(med.unit_cost);
      const sup = suppliers.find((s) => s.id === med.default_supplier_id);
      if (sup) {
        setSupplierId(sup.id);
        setLeadTimeDays(sup.lead_time_days);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (initialBatch) {
        await onUpdate(initialBatch.id, {
          available_quantity: availableQty,
          min_stock_level: minStockLevel,
          daily_consumption: dailyConsumption,
          expiry_date: expiryDate,
          supplier_id: supplierId,
          procurement_lead_time_days: leadTimeDays,
          unit_cost: unitCost,
          notes: notes || undefined,
        });
      } else {
        await onCreate({
          batch_code: batchCode,
          facility_id: facilityId,
          medicine_id: medicineId,
          supplier_id: supplierId,
          available_quantity: availableQty,
          min_stock_level: minStockLevel,
          daily_consumption: dailyConsumption,
          expiry_date: expiryDate,
          received_date: receivedDate,
          procurement_lead_time_days: leadTimeDays,
          unit_cost: unitCost,
          notes: notes || undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save inventory batch.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-navy-900">
            {initialBatch ? `Update Batch ${initialBatch.batch_code}` : 'Add Inventory Batch'}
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
                Batch ID
              </label>
              <input
                type="text"
                required
                disabled={Boolean(initialBatch)}
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Facility
              </label>
              <select
                disabled={Boolean(initialBatch)}
                value={facilityId}
                onChange={(e) => setFacilityId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Medicine
              </label>
              <select
                disabled={Boolean(initialBatch)}
                value={medicineId}
                onChange={(e) => handleMedicineChange(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              >
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.medicine_code} — {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => {
                  const sid = Number(e.target.value);
                  setSupplierId(sid);
                  const sup = suppliers.find((s) => s.id === sid);
                  if (sup) setLeadTimeDays(sup.lead_time_days);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Available Qty
              </label>
              <input
                type="number"
                min={0}
                required
                value={availableQty}
                onChange={(e) => setAvailableQty(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Min Stock Level
              </label>
              <input
                type="number"
                min={0}
                required
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Daily Consumption
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                required
                value={dailyConsumption}
                onChange={(e) => setDailyConsumption(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Expiry Date
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Received Date
              </label>
              <input
                type="date"
                required
                disabled={Boolean(initialBatch)}
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Lead Time (Days)
              </label>
              <input
                type="number"
                min={1}
                required
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Notes
            </label>
            <input
              type="text"
              placeholder="Optional storage or audit notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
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
              {submitting ? 'Saving...' : initialBatch ? 'Save Changes' : 'Add Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
