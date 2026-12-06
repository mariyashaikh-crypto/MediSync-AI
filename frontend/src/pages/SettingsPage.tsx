import { useState } from 'react';
import { CheckCircle2, Database, Sliders } from 'lucide-react';

export function SettingsPage() {
  const [nearExpiryDays, setNearExpiryDays] = useState(60);
  const [criticalRatio, setCriticalRatio] = useState(40);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem(
      'medisync_settings',
      JSON.stringify({ nearExpiryDays, criticalRatio, autoRefresh })
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-navy-900">Platform Settings</h2>
        <p className="text-sm text-slate-500">
          Configure threshold parameters, alert windows, and backend connectivity preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="h-5 w-5 text-teal-600" />
          <h3 className="text-base font-semibold text-navy-900">Alert &amp; Monitoring Thresholds</h3>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Near-Expiry Warning Window (Days)
            </label>
            <input
              type="number"
              min={7}
              max={180}
              value={nearExpiryDays}
              onChange={(e) => setNearExpiryDays(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Critical Stock Threshold (% of Min Stock)
            </label>
            <input
              type="number"
              min={10}
              max={90}
              value={criticalRatio}
              onChange={(e) => setCriticalRatio(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-3 pt-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          Automatically refresh dashboard overview after inventory updates
        </label>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700">
              <CheckCircle2 className="h-4 w-4" /> Settings saved locally
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900"
          >
            Save Preferences
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Database className="h-5 w-5 text-navy-700" />
          <h3 className="text-base font-semibold text-navy-900">System Architecture (Phase 1)</h3>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-500">Backend Engine</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">FastAPI + SQLAlchemy 2.0 + SQLite</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Data Processing</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">Pandas &amp; NumPy</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Frontend Stack</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">React + TypeScript + Tailwind CSS + Recharts</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">API Endpoint</dt>
            <dd className="mt-0.5 font-mono text-xs text-teal-700">/api (Proxied to 127.0.0.1:8000)</dd>
          </div>
        </dl>
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
          <strong>Disclaimer:</strong> MediSync AI is a simulated healthcare supply-chain decision-support
          prototype populated with synthetic facility and inventory data. It is not a clinically validated
          production medical system.
        </div>
      </div>
    </div>
  );
}
