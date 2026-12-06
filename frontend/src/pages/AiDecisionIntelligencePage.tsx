import { useMemo, useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  HelpCircle,
  Info,
  Layers,
  Search,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import type { AIInsight, InventoryBatch, StockoutAssessment } from '../types';

interface AiDecisionIntelligencePageProps {
  batches: InventoryBatch[];
  insights: AIInsight[];
  stockouts: StockoutAssessment[];
}

export function AiDecisionIntelligencePage({
  batches,
  insights,
  stockouts,
}: AiDecisionIntelligencePageProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');

  const filteredInsights = useMemo(() => {
    const q = search.trim().toLowerCase();
    return insights.filter((i) => {
      if (typeFilter !== 'all' && i.insight_type !== typeFilter) return false;
      if (severityFilter !== 'all' && i.severity !== severityFilter) return false;
      if (q) {
        return (
          i.title.toLowerCase().includes(q) ||
          i.medicine_affected.toLowerCase().includes(q) ||
          i.facility_affected.toLowerCase().includes(q) ||
          i.what_is_happening.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [insights, search, typeFilter, severityFilter]);

  // Challenge validation matrix for MED-X, MED-Y, MED-Z across FAC-A, FAC-B, FAC-C
  const targetCodes = ['MED-X', 'MED-Y', 'MED-Z'];
  const facilityCodes = ['FAC-A', 'FAC-B', 'FAC-C'];

  const matrix = facilityCodes.map((fCode) => {
    const cells: Record<string, { qty: number; risk: string; days: number }> = {};
    for (const mCode of targetCodes) {
      const qty = batches
        .filter((b) => b.facility_code === fCode && b.medicine_code === mCode && b.days_until_expiry > 0)
        .reduce((sum, b) => sum + b.available_quantity, 0);
      const assess = stockouts.find(
        (s) => s.facility_code === fCode && s.medicine_code === mCode
      );
      cells[mCode] = {
        qty,
        risk: assess?.risk_level || 'Low',
        days: assess?.days_until_stockout ?? 0,
      };
    }
    return { facility: fCode, cells };
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-navy-900 via-navy-800 to-teal-800 p-6 text-white shadow-md">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-teal-300 ring-1 ring-white/20">
            <BrainCircuit className="h-6 w-6" />
          </div>
          <div>
            <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 text-xs font-semibold text-teal-200 ring-1 ring-teal-400/30">
              Explainable AI Decision Engine &bull; {insights.length} Active Findings
            </span>
            <h2 className="mt-2 text-xl font-bold">AI Decision Intelligence &amp; Explanations</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-200">
              Every recommendation below is deterministically computed from SQLite inventory batches,
              30-day consumption histories, supplier lead times, and cold-chain transport constraints.
            </p>
          </div>
        </div>
      </div>

      {/* Challenge Scenario Matrix */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-navy-900">
              Challenge Scenario Matrix (Live Stock &amp; Predicted Risk)
            </h3>
            <p className="text-xs text-slate-500">
              Updates automatically when simulated transfers or purchase orders are completed
            </p>
          </div>
          <Layers className="h-5 w-5 text-teal-600" />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3 text-right">Medicine X</th>
                <th className="px-4 py-3 text-right">Medicine Y</th>
                <th className="px-4 py-3 text-right">Medicine Z</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.map((row) => (
                <tr key={row.facility}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{row.facility}</td>
                  {targetCodes.map((code) => {
                    const cell = row.cells[code];
                    return (
                      <td key={code} className="px-4 py-3 text-right">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span className="font-bold text-slate-900">
                            {cell.qty} units ({cell.days}d)
                          </span>
                          <StatusBadge status={cell.risk} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search insights by medicine, facility, or keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="all">All Insight Types</option>
          <option value="stockout">Stockout Risk</option>
          <option value="expiry">Expiry Wastage</option>
          <option value="redistribution">Redistribution Match</option>
          <option value="procurement">Procurement Decision</option>
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="all">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Info">Info</option>
        </select>
      </div>

      {/* Explainable Insight Cards */}
      <div className="space-y-4">
        {filteredInsights.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
            No AI insights match your current search or filters.
          </div>
        ) : (
          filteredInsights.map((insight) => (
          <div
            key={insight.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 shrink-0 text-teal-600" />
                <div>
                  <h3 className="text-base font-bold text-navy-900">{insight.title}</h3>
                  <p className="text-xs text-slate-500">
                    {insight.medicine_affected} &bull; {insight.facility_affected}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                  {insight.insight_type}
                </span>
                <StatusBadge status={insight.severity} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3 text-xs leading-relaxed">
                <div>
                  <span className="font-bold uppercase tracking-wide text-navy-800">
                    1. What is happening
                  </span>
                  <p className="mt-1 text-slate-700">{insight.what_is_happening}</p>
                </div>
                <div>
                  <span className="font-bold uppercase tracking-wide text-navy-800">
                    2. Why it is occurring
                  </span>
                  <p className="mt-1 text-slate-700">{insight.why_occurring}</p>
                </div>
                <div>
                  <span className="font-bold uppercase tracking-wide text-navy-800">
                    3. Supporting Data
                  </span>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                    {insight.supporting_data.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-teal-900">
                    <CheckCircle2 className="h-3.5 w-3.5" /> 4. Recommended Action
                  </span>
                  <p className="mt-1 font-medium text-teal-950">{insight.recommended_action}</p>
                </div>

                <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3.5">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-navy-900">
                    <Info className="h-3.5 w-3.5" /> 5. Expected Benefit
                  </span>
                  <p className="mt-1 text-navy-900">{insight.expected_benefit}</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-slate-600">
                    <HelpCircle className="h-3.5 w-3.5" /> 6. Assumptions &amp; Limitations
                  </span>
                  <p className="mt-1 text-slate-600">{insight.assumptions_and_limitations}</p>
                </div>
              </div>
            </div>
          </div>
        ))
        )}
      </div>
    </div>
  );
}
