import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'teal' | 'amber' | 'red';
  onClick?: () => void;
}

const TONE_MAP = {
  navy: {
    iconBg: 'bg-navy-50 text-navy-700 border-navy-100',
    accent: 'border-l-navy-600',
  },
  teal: {
    iconBg: 'bg-teal-50 text-teal-700 border-teal-100',
    accent: 'border-l-teal-600',
  },
  amber: {
    iconBg: 'bg-amber-50 text-amber-700 border-amber-100',
    accent: 'border-l-amber-500',
  },
  red: {
    iconBg: 'bg-red-50 text-red-700 border-red-100',
    accent: 'border-l-red-500',
  },
};

export function KpiCard({ title, value, subtitle, icon: Icon, tone = 'navy', onClick }: KpiCardProps) {
  const styles = TONE_MAP[tone];
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border border-slate-200 border-l-4 ${styles.accent} bg-white p-4 shadow-sm transition-all ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${styles.iconBg}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
