import { useMemo, useState } from 'react';
import { AlertTriangle, Search, ShieldAlert, TrendingDown, TrendingUp, Minus } from 'lucide-react';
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
import type { FacilitySummary, StockoutAssessment } from '../types';

interface StockoutIntelligencePageProps {
  assessments: StockoutAssessment[];
  facilities: FacilitySummary[];
}

export function StockoutIntelligencePage({ assessments, facilities }: StockoutIntelligencePageProps) {
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState<StockoutAssessment | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assessments.filter((a) => {
      if (facilityFilter !== 'all' && String(a.facility_id) !== facilityFilter) return false;
      if (riskFilter !== 'all' && a.risk_level !== riskFilter) return false;
      if (q) {
        return (
          a.medicine_name.toLowerCase().includes(q) ||
          a.medicine_code.toLowerCase().includes(q) ||
          a.facility_name.toLowerCase().includes(q) ||
          a.facility_code.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assessments, search, facilityFilter, riskFilter]);

  const criticalBeforeLead = assessments.filter((a) => a.stockout_before_replenishment).length;
  const criticalCount = assessments.filter((a) => a.risk_level === 'Critical').length;
  const highCount = assessments.filter((a) => a.risk_level === 'High').length;
  const increasingCount = assessments.filter((a) => a.trend_direction === 'increasing').length;

  const chartData = useMemo(
    () =>
      assessments
        .filter((a) => a.risk_level === 'Critical' || a.risk_level === 'High')
        .slice(0, 10)
        .map((a) => ({
          label: `${a.facility_code} ${a.medicine_code}`,
          days_left: a.days_until_stockout,
          lead_time: a.lead_time_days,
        })),
    [assessments]
  );

  const activeDetail = selectedItem || filtered[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Predictive Stockout Intelligence</h2>
          <p className="text-sm text-slate-500">
            Trend-aware rolling demand forecasting, safety stock evaluation, and lead-time stockout detection.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
          Phase 2 Forecasting Engine Active
        </span>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-red-700">
            <ShieldAlert className="h-4 w-4" />
            Before Replenishment
          </div>
          <p className="mt-2 text-2xl font-bold text-red-900">{criticalBeforeLead}</p>
          <p className="mt-0.5 text-xs text-red-700">Deplete before supplier lead time</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-rose-700">
            <AlertTriangle className="h-4 w-4" />
            Critical Risk Pairs
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900">{criticalCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Immediate intervention required</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="text-xs font-semibold uppercase text-amber-700">High Risk Pairs</div>
          <p className="mt-2 text-2xl font-bold text-amber-900">{highCount}</p>
          <p className="mt-0.5 text-xs text-amber-700">Below minimum stock or tight buffer</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-teal-700">
            <TrendingUp className="h-4 w-4" />
            Rising Demand Trends
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900">{increasingCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Positive 14-day consumption slope</p>
        </div>
      </div>

      {/* Chart + Selected Explanation Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="text-base font-semibold text-navy-900">
            Days Until Stockout vs. Supplier Lead Time (At-Risk Items)
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Items where teal bar (days remaining) is shorter than navy bar (lead time) stock out before supplier arrival
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 16, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#475569' }} angle={-18} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="days_left" name="Days Until Stockout" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="lead_time" name="Supplier Lead Time (d)" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-semibold text-navy-900">Forecast Breakdown</h3>
          {activeDetail ? (
            <div className="mt-3 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <p className="font-bold text-navy-900">{activeDetail.medicine_name}</p>
                  <p className="text-slate-500">{activeDetail.facility_name}</p>
                </div>
                <StatusBadge status={activeDetail.risk_level} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <span className="text-slate-500">Usable Stock</span>
                  <p className="text-sm font-bold text-navy-900">
                    {activeDetail.usable_quantity} {activeDetail.unit}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <span className="text-slate-500">Safety Stock</span>
                  <p className="text-sm font-bold text-navy-900">
                    {activeDetail.safety_stock} {activeDetail.unit}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <span className="text-slate-500">7d / 14d Avg</span>
                  <p className="text-sm font-bold text-slate-900">
                    {activeDetail.rolling_7d_avg} / {activeDetail.rolling_14d_avg}/d
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <span className="text-slate-500">Predicted Date</span>
                  <p className="text-sm font-bold text-red-700">
                    {activeDetail.predicted_stockout_date || 'Stable'}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-slate-700 leading-relaxed">
                <p className="font-semibold text-teal-900">{activeDetail.forecast_method}</p>
                <p className="mt-1">{activeDetail.explanation}</p>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">Select a row below to inspect its forecast details.</p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search facility or medicine..."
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
              {f.facility_code} — {f.name.split(' - ')[1] || f.name}
            </option>
          ))}
        </select>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="all">All Risk Levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      {/* Assessments Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3 text-right">Usable Qty</th>
                <th className="px-4 py-3 text-right">Forecast Demand</th>
                <th className="px-4 py-3">Trend</th>
                <th className="px-4 py-3 text-right">Days Left</th>
                <th className="px-4 py-3">Stockout Date</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-sm text-slate-500">
                    No stockout assessments match your current search or filters.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                <tr
                  key={`${a.facility_id}-${a.medicine_id}`}
                  onClick={() => setSelectedItem(a)}
                  className={`cursor-pointer transition-colors hover:bg-teal-50/40 ${
                    activeDetail?.facility_id === a.facility_id && activeDetail?.medicine_id === a.medicine_id
                      ? 'bg-teal-50/50'
                      : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <span className="rounded bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy-800">
                      {a.facility_code}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{a.medicine_name}</div>
                    <div className="text-xs text-slate-500">
                      Min: {a.min_stock_level} | Safety: {a.safety_stock} | Lead: {a.lead_time_days}d
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                    {a.usable_quantity} {a.unit}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                    {a.forecast_daily_demand}/day
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium capitalize ${
                        a.trend_direction === 'increasing'
                          ? 'text-red-600'
                          : a.trend_direction === 'decreasing'
                            ? 'text-teal-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {a.trend_direction === 'increasing' && <TrendingUp className="h-3.5 w-3.5" />}
                      {a.trend_direction === 'decreasing' && <TrendingDown className="h-3.5 w-3.5" />}
                      {a.trend_direction === 'stable' && <Minus className="h-3.5 w-3.5" />}
                      {a.trend_direction}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                    <span className={a.stockout_before_replenishment ? 'text-red-700' : 'text-slate-900'}>
                      {a.days_until_stockout}d
                    </span>
                    {a.stockout_before_replenishment && (
                      <div className="text-[10px] font-bold uppercase text-red-600">Before Lead!</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                    {a.predicted_stockout_date || '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={a.risk_level} />
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{a.explanation}</td>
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
