import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Clock,
  Layers,
  Package,
  ShoppingCart,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import type { DashboardOverview, NavSectionId } from '../types';

interface OverviewPageProps {
  overview: DashboardOverview | null;
  loading: boolean;
  onNavigate: (section: NavSectionId) => void;
}

export function OverviewPage({ overview, loading, onNavigate }: OverviewPageProps) {
  if (loading || !overview) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Healthcare Facilities"
          value={overview.total_facilities}
          subtitle="Active network sites"
          icon={Building2}
          tone="navy"
          onClick={() => onNavigate('facilities')}
        />
        <KpiCard
          title="Medicine Types"
          value={overview.total_medicine_types}
          subtitle="Tracked SKU formulations"
          icon={Layers}
          tone="teal"
          onClick={() => onNavigate('inventory')}
        />
        <KpiCard
          title="Total Available Stock"
          value={overview.total_available_stock.toLocaleString()}
          subtitle="Units across all active batches"
          icon={Package}
          tone="navy"
          onClick={() => onNavigate('inventory')}
        />
        <KpiCard
          title="Critical Stock Alerts"
          value={overview.critical_stock_alerts}
          subtitle="Facility-medicine shortages"
          icon={AlertTriangle}
          tone="red"
          onClick={() => onNavigate('stockout')}
        />
        <KpiCard
          title="Near-Expiry Medicines"
          value={overview.near_expiry_medicines}
          subtitle="Batches expiring within 60 days"
          icon={Clock}
          tone="amber"
          onClick={() => onNavigate('expiry')}
        />
        <KpiCard
          title="Pending Redistribution"
          value={overview.pending_redistribution_proposals}
          subtitle="Inter-facility transfer proposals"
          icon={ArrowLeftRight}
          tone="teal"
          onClick={() => onNavigate('redistribution')}
        />
        <KpiCard
          title="Procurement Requirements"
          value={overview.procurement_requirements}
          subtitle="Recommended & active orders"
          icon={ShoppingCart}
          tone="navy"
          onClick={() => onNavigate('procurement')}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Consumption Trends */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Network Consumption Trends</h2>
              <p className="text-xs text-slate-500">Total daily medicine consumption (last 14 days)</p>
            </div>
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700">
              Pandas Aggregated
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overview.consumption_trends} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="tealGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(val: string) => val.slice(5)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total_consumed"
                  name="Total Consumed (Units)"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  fill="url(#tealGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stock Risk Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-navy-900">Batch Stock Risk</h2>
            <p className="text-xs text-slate-500">Health status across all active batches</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview.stock_risk_breakdown}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {overview.stock_risk_breakdown.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
            {overview.stock_risk_breakdown.map((s) => (
              <div key={s.status} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.status}
                </span>
                <span className="font-semibold text-slate-900">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Inventory Distribution by Facility */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-navy-900">Inventory Distribution by Facility</h2>
            <p className="text-xs text-slate-500">Available units vs. critical & near-expiry exposure</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.facility_distribution} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="facility_name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total_stock" name="Available Stock" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-navy-900">Stock by Therapeutic Category</h2>
            <p className="text-xs text-slate-500">Total units held per medical category</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overview.category_distribution}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={135}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total_stock" name="Total Stock" fill="#0d9488" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Alerts and Recommended Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Alerts */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Recent Supply Alerts</h2>
              <p className="text-xs text-slate-500">Immediate threshold & expiry warnings</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stockout')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {overview.recent_alerts.map((alert) => (
              <div
                key={alert.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                  alert.severity === 'critical'
                    ? 'border-red-200 bg-red-50/60'
                    : 'border-amber-200 bg-amber-50/60'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    alert.severity === 'critical'
                      ? 'bg-red-100 text-red-600'
                      : 'bg-amber-100 text-amber-600'
                  }`}
                >
                  {alert.severity === 'critical' ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{alert.title}</p>
                    <span className="shrink-0 rounded bg-white/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {alert.category}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{alert.description}</p>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">{alert.facility_name}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Actions */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy-900">Recommended Actions</h2>
              <p className="text-xs text-slate-500">Pending network proposals and procurement tasks</p>
            </div>
          </div>
          <div className="space-y-3">
            {overview.recommended_actions.map((act) => (
              <div
                key={act.id}
                onClick={() => onNavigate(act.target_page as NavSectionId)}
                className="group flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-all hover:border-teal-300 hover:bg-teal-50/30"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        act.priority === 'high'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-navy-100 text-navy-700'
                      }`}
                    >
                      {act.priority} priority
                    </span>
                    <span className="text-[11px] font-medium capitalize text-slate-500">
                      {act.action_type}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">{act.title}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-600">{act.summary}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
