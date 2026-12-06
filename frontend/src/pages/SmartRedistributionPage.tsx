import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  RefreshCw,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import type {
  FacilitySummary,
  Medicine,
  RedistributionOpportunity,
  TransferProposal,
  TransportationRoute,
} from '../types';

interface SmartRedistributionPageProps {
  proposals: TransferProposal[];
  opportunities: RedistributionOpportunity[];
  routes: TransportationRoute[];
  facilities: FacilitySummary[];
  medicines: Medicine[];
  onUpdateStatus: (id: number, status: TransferProposal['status']) => Promise<void>;
  onSyncProposals: () => Promise<void>;
  onCreateProposal: (payload: {
    from_facility_id: number;
    to_facility_id: number;
    medicine_id: number;
    quantity: number;
    reason: string;
    estimated_transit_hours: number;
  }) => Promise<void>;
}

export function SmartRedistributionPage({
  proposals,
  opportunities,
  routes,
  facilities,
  medicines,
  onUpdateStatus,
  onSyncProposals,
  onCreateProposal,
}: SmartRedistributionPageProps) {
  const [showForm, setShowForm] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    proposal: TransferProposal;
    targetStatus: 'completed' | 'rejected';
  } | null>(null);

  const [fromId, setFromId] = useState<number>(facilities[1]?.id || facilities[0]?.id || 1);
  const [toId, setToId] = useState<number>(facilities[0]?.id || 2);
  const [medId, setMedId] = useState<number>(medicines[0]?.id || 1);
  const [qty, setQty] = useState<number>(20);
  const [reason, setReason] = useState('Manual facility stock balancing');

  const handleSync = async () => {
    setSyncing(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await onSyncProposals();
      setActionMsg('AI Redistribution Engine synchronized non-duplicate transfer proposals from live stock.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleTransition = async (id: number, newStatus: TransferProposal['status'], code: string) => {
    setBusyId(id);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await onUpdateStatus(id, newStatus);
      if (newStatus === 'completed') {
        setActionMsg(
          `Transfer ${code} completed: Donor & recipient inventories updated in SQLite and AI predictions refreshed.`
        );
      } else if (newStatus === 'rejected') {
        setActionMsg(`Transfer ${code} rejected. Inventory levels remain unchanged.`);
      } else {
        setActionMsg(`Transfer ${code} marked as ${newStatus.replace('_', ' ')}.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const route = routes.find((r) => r.from_facility_id === fromId && r.to_facility_id === toId);
      await onCreateProposal({
        from_facility_id: fromId,
        to_facility_id: toId,
        medicine_id: medId,
        quantity: qty,
        reason,
        estimated_transit_hours: route?.estimated_transit_hours || 1.5,
      });
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create transfer proposal.');
    }
  };

  const filteredProposals = proposals.filter(
    (p) => statusFilter === 'all' || p.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Smart Resource Redistribution</h2>
          <p className="text-sm text-slate-500">
            Matches shortage facilities with safe donor surplus respecting safety stock, FEFO expiry, and cold-chain transit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Evaluating...' : 'Run Redistribution Engine'}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-navy-200 bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50"
          >
            <Plus className="h-4 w-4" />
            Manual Proposal
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
          {actionMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-teal-200 bg-white p-5 shadow-sm"
        >
          <h3 className="text-sm font-bold text-navy-900">Create Manual Transfer Proposal</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600">From Facility</label>
              <select
                value={fromId}
                onChange={(e) => setFromId(Number(e.target.value))}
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
              <label className="block text-xs font-semibold text-slate-600">To Facility</label>
              <select
                value={toId}
                onChange={(e) => setToId(Number(e.target.value))}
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
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for transfer"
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
                Submit Proposal
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Transfer Proposals Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-navy-900">
              Transfer Proposals &amp; Demo Workflow ({filteredProposals.length})
            </h3>
            <p className="text-xs text-slate-500">
              Approve &rarr; Dispatch &rarr; Complete transfers to atomically update both facilities&apos; stock
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="in_transit">In Transit</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Proposal</th>
                <th className="px-4 py-3">Route &amp; Transit</th>
                <th className="px-4 py-3">Medicine &amp; Batch</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3">Justification &amp; Risk Reduction</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Simulated Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProposals.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="font-mono text-xs font-bold text-navy-800">{p.proposal_code}</div>
                    <div className="text-[11px] text-slate-500">Score: {p.priority_score}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <span>{p.from_facility_name.split(' - ')[0]}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                      <span>{p.to_facility_name.split(' - ')[0]}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Delivery: ~{p.estimated_transit_hours} hrs
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{p.medicine_name}</div>
                    {p.batch_code && (
                      <div className="font-mono text-[11px] text-teal-700">Batch: {p.batch_code}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-navy-900">
                    {p.quantity} units
                  </td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">
                    <p>{p.reason}</p>
                    {p.risk_reduction_summary && (
                      <p className="mt-1 font-medium text-teal-700">{p.risk_reduction_summary}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {p.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleTransition(p.id, 'approved', p.proposal_code)}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => setPendingConfirm({ proposal: p, targetStatus: 'rejected' })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                          >
                            <X className="h-3 w-3" /> Reject
                          </button>
                        </>
                      )}
                      {p.status === 'approved' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleTransition(p.id, 'in_transit', p.proposal_code)}
                            className="inline-flex items-center gap-1 rounded-lg bg-navy-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-navy-800 disabled:opacity-50"
                          >
                            <Truck className="h-3 w-3" /> Dispatch
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => setPendingConfirm({ proposal: p, targetStatus: 'completed' })}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Complete Transfer
                          </button>
                        </>
                      )}
                      {p.status === 'in_transit' && (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => setPendingConfirm({ proposal: p, targetStatus: 'completed' })}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Mark Delivered
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Engine Ranked Opportunities */}
      {opportunities.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
            <Sparkles className="h-5 w-5 text-teal-600" />
            <div>
              <h3 className="text-base font-semibold text-navy-900">
                Unproposed Redistribution Matches ({opportunities.filter((o) => !o.already_proposed).length})
              </h3>
              <p className="text-xs text-slate-500">
                Additional feasible transfers calculated after subtracting active committed transfers
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
            {opportunities
              .filter((o) => !o.already_proposed)
              .slice(0, 6)
              .map((o) => (
                <div
                  key={`${o.from_facility_code}-${o.to_facility_code}-${o.batch_code}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-navy-900">
                      {o.from_facility_code} &rarr; {o.to_facility_code} ({o.medicine_code})
                    </span>
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
                      Score {o.priority_score}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-700">
                    Recommended: <strong>{o.recommended_quantity} {o.unit}</strong> from batch{' '}
                    <span className="font-mono">{o.batch_code}</span> ({o.usable_days_after_delivery}d usable after{' '}
                    {o.estimated_transit_hours}h transit)
                  </p>
                  <p className="mt-1 text-teal-700 font-medium">{o.risk_reduction_summary}</p>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Transportation Network */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
          <Truck className="h-5 w-5 text-teal-600" />
          <h3 className="text-base font-semibold text-navy-900">
            Configured Transportation Lanes ({routes.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Route ID</th>
                <th className="px-4 py-3">Origin &rarr; Destination</th>
                <th className="px-4 py-3">Transport Mode</th>
                <th className="px-4 py-3 text-right">Distance</th>
                <th className="px-4 py-3 text-right">Transit Time</th>
                <th className="px-4 py-3">Cold Chain</th>
                <th className="px-4 py-3 text-right">Trip Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routes.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-navy-800">{r.route_code}</td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800">
                    {r.from_facility_name.split(' - ')[0]} &rarr; {r.to_facility_name.split(' - ')[0]}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{r.transport_mode}</td>
                  <td className="px-4 py-3 text-right text-slate-700">{r.distance_km} km</td>
                  <td className="px-4 py-3 text-right text-slate-700">{r.estimated_transit_hours} hrs</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.cold_chain_capable ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.cold_chain_capable ? '2°C - 8°C Ready' : 'Ambient Only'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">${r.cost_per_trip.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.targetStatus === 'completed'
            ? `Complete Simulated Transfer ${pendingConfirm?.proposal.proposal_code}`
            : `Reject Proposal ${pendingConfirm?.proposal.proposal_code}`
        }
        message={
          pendingConfirm?.targetStatus === 'completed'
            ? `This will deduct ${pendingConfirm.proposal.quantity} units of ${pendingConfirm.proposal.medicine_name} from ${pendingConfirm.proposal.from_facility_name} and credit ${pendingConfirm.proposal.to_facility_name}. Stockout, expiry, and procurement predictions will recalculate automatically.`
            : `Rejecting proposal ${pendingConfirm?.proposal.proposal_code || ''} will close it without modifying either facility's inventory.`
        }
        confirmLabel={pendingConfirm?.targetStatus === 'completed' ? 'Complete Transfer' : 'Reject Proposal'}
        tone={pendingConfirm?.targetStatus === 'rejected' ? 'danger' : 'primary'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={async () => {
          if (pendingConfirm) {
            const { proposal, targetStatus } = pendingConfirm;
            setPendingConfirm(null);
            await handleTransition(proposal.id, targetStatus, proposal.proposal_code);
          }
        }}
      />
    </div>
  );
}
