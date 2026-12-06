import { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Clock, DollarSign, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge';
import type { BatchExpiryAnalysis, FacilitySummary } from '../types';

interface ExpiryIntelligencePageProps {
  expiryItems: BatchExpiryAnalysis[];
  facilities: FacilitySummary[];
}

export function ExpiryIntelligencePage({ expiryItems, facilities }: ExpiryIntelligencePageProps) {
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expiryItems.filter((e) => {
      if (facilityFilter !== 'all' && String(e.facility_id) !== facilityFilter) return false;
      if (categoryFilter !== 'all' && e.expiry_category !== categoryFilter) return false;
      if (q) {
        return (
          e.batch_code.toLowerCase().includes(q) ||
          e.medicine_name.toLowerCase().includes(q) ||
          e.medicine_code.toLowerCase().includes(q) ||
          e.facility_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [expiryItems, search, facilityFilter, categoryFilter]);

  const expiredCount = expiryItems.filter((e) => e.expiry_category === 'Expired').length;
  const criticalCount = expiryItems.filter((e) => e.expiry_category === 'Critical (<=30d)').length;
  const totalWastageUnits = expiryItems.reduce((sum, e) => sum + e.potential_wastage_units, 0);
  const totalWastageValue = expiryItems.reduce((sum, e) => sum + e.potential_wastage_value, 0);

  const chartData = useMemo(
    () =>
      expiryItems
        .filter((e) => e.potential_wastage_units > 0 || e.days_remaining <= 45)
        .slice(0, 8)
        .map((e) => ({
          batch: e.batch_code,
          consumed: e.expected_consumption_before_expiry,
          wastage: e.potential_wastage_units,
        })),
    [expiryItems]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Medicine Expiry &amp; FEFO Intelligence</h2>
          <p className="text-sm text-slate-500">
            Batch shelf-life monitoring, FEFO consumption projections, wastage estimation, and transfer eligibility.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
          FEFO Consumption Model Active
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-red-700">
            <Ban className="h-4 w-4" />
            Expired (Quarantine)
          </div>
          <p className="mt-2 text-2xl font-bold text-red-900">{expiredCount} batches</p>
          <p className="mt-0.5 text-xs text-red-700">Blocked from dispensing &amp; transfer</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-amber-700">
            <Clock className="h-4 w-4" />
            Critical Expiry (&le;30d)
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-900">{criticalCount} batches</p>
          <p className="mt-0.5 text-xs text-amber-700">Priority FEFO or redistribution</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-500">Projected Wastage Units</div>
          <p className="mt-2 text-2xl font-bold text-navy-900">{totalWastageUnits} units</p>
          <p className="mt-0.5 text-xs text-slate-500">Likely unused before expiry</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <DollarSign className="h-4 w-4" />
            Estimated Wastage Value
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">
            ${totalWastageValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Mitigable via redistribution</p>
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-semibold text-navy-900">
          FEFO Consumption vs. Projected Wastage (At-Risk Batches)
        </h3>
        <p className="mb-4 text-xs text-slate-500">
          Units expected to be consumed locally before expiry vs. surplus units at risk of expiring unused
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="batch" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="consumed" name="Consumed Before Expiry" stackId="a" fill="#0d9488" />
              <Bar dataKey="wastage" name="Projected Wastage" stackId="a" fill="#dc2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search batch ID, medicine, facility..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>
        <select
          value={facilityFilter}
          onChange={(e) => setFacilityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="all">All Facilities</option>
          {facilities.map((f) => (
            <option key={f.id} value={f.id}>
              {f.facility_code}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="all">All Shelf-Life Tiers</option>
          <option value="Expired">Expired</option>
          <option value="Critical (<=30d)">Critical (&le;30d)</option>
          <option value="Near Expiry (31-60d)">Near Expiry (31-60d)</option>
          <option value="Watchlist (61-90d)">Watchlist (61-90d)</option>
          <option value="Healthy (&gt;90d)">Healthy (&gt;90d)</option>
        </select>
      </div>

      {/* FEFO Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Batch ID</th>
                <th className="px-4 py-3">Facility &amp; Medicine</th>
                <th className="px-4 py-3 text-center">FEFO Rank</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3">Shelf Life</th>
                <th className="px-4 py-3 text-right">Est. Consumed</th>
                <th className="px-4 py-3 text-right">Wastage Risk</th>
                <th className="px-4 py-3">Transfer Guard</th>
                <th className="px-4 py-3">Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-sm text-slate-500">
                    No batches match your current expiry filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => (
                <tr key={e.batch_id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-navy-800">
                    {e.batch_code}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{e.medicine_name}</div>
                    <div className="text-xs text-slate-500">{e.facility_name}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {e.fefo_rank > 0 ? (
                      <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-bold text-navy-800">
                        #{e.fefo_rank}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-red-600">Quarantine</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                    {e.available_quantity} {e.unit}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="text-xs font-semibold text-slate-800">
                      {e.days_remaining <= 0 ? `${e.days_remaining}d` : `${e.days_remaining}d`} ({e.expiry_date})
                    </div>
                    <div className="mt-0.5">
                      <StatusBadge status={e.expiry_category} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                    {e.expected_consumption_before_expiry} {e.unit}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {e.potential_wastage_units > 0 ? (
                      <div>
                        <span className="font-bold text-red-700">
                          {e.potential_wastage_units} {e.unit}
                        </span>
                        <div className="text-[11px] text-red-600">${e.potential_wastage_value.toFixed(2)}</div>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-teal-700">0 wastage</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {e.is_suitable_for_transfer ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Eligible
                      </span>
                    ) : (
                      <span
                        title={e.unsuitability_reason || ''}
                        className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700"
                      >
                        <Ban className="h-3.5 w-3.5" /> Blocked
                      </span>
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {e.unsuitability_reason ? (
                      <span className="text-red-700">{e.unsuitability_reason} </span>
                    ) : null}
                    {e.recommended_action}
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
