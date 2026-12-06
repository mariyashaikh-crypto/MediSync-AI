interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const STYLE_MAP: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  critical: {
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-700',
    dot: 'bg-red-500',
    label: 'Critical',
  },
  low: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
    label: 'Low Stock',
  },
  healthy: {
    bg: 'bg-teal-50 border-teal-200',
    text: 'text-teal-700',
    dot: 'bg-teal-600',
    label: 'Healthy',
  },
  surplus: {
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-navy-700',
    dot: 'bg-navy-600',
    label: 'Surplus',
  },
  expired: {
    bg: 'bg-red-100 border-red-300',
    text: 'text-red-800',
    dot: 'bg-red-600',
    label: 'Expired',
  },
  critical_expiry: {
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
    label: 'Expires ≤30d',
  },
  near_expiry: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
    label: 'Near Expiry',
  },
  normal: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Valid',
  },
  pending: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
    label: 'Pending',
  },
  approved: {
    bg: 'bg-teal-50 border-teal-200',
    text: 'text-teal-700',
    dot: 'bg-teal-500',
    label: 'Approved',
  },
  in_transit: {
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-700',
    dot: 'bg-blue-500',
    label: 'In Transit',
  },
  completed: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Completed',
  },
  received: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Received',
  },
  rejected: {
    bg: 'bg-slate-100 border-slate-300',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
    label: 'Rejected',
  },
  cancelled: {
    bg: 'bg-slate-100 border-slate-300',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
    label: 'Cancelled',
  },
  recommended: {
    bg: 'bg-indigo-50 border-indigo-200',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500',
    label: 'Recommended',
  },
  ordered: {
    bg: 'bg-teal-50 border-teal-200',
    text: 'text-teal-700',
    dot: 'bg-teal-600',
    label: 'Ordered',
  },
  Critical: {
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-700',
    dot: 'bg-red-500',
    label: 'Critical',
  },
  High: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
    label: 'High',
  },
  Medium: {
    bg: 'bg-sky-50 border-sky-200',
    text: 'text-sky-700',
    dot: 'bg-sky-500',
    label: 'Medium',
  },
  Low: {
    bg: 'bg-teal-50 border-teal-200',
    text: 'text-teal-700',
    dot: 'bg-teal-500',
    label: 'Low',
  },
  Info: {
    bg: 'bg-indigo-50 border-indigo-200',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500',
    label: 'Info',
  },
  'Urgent Reorder': {
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-700',
    dot: 'bg-red-500',
    label: 'Urgent Reorder',
  },
  'Reorder Recommended': {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
    label: 'Reorder Recommended',
  },
  'Covered by Redistribution': {
    bg: 'bg-teal-50 border-teal-200',
    text: 'text-teal-700',
    dot: 'bg-teal-600',
    label: 'Covered by Transfer',
  },
  Adequate: {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
    label: 'Adequate',
  },
  Expired: {
    bg: 'bg-red-100 border-red-300',
    text: 'text-red-800',
    dot: 'bg-red-600',
    label: 'Expired',
  },
  'Critical (<=30d)': {
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
    label: 'Critical (<=30d)',
  },
  'Near Expiry (31-60d)': {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
    label: 'Near Expiry (31-60d)',
  },
  'Watchlist (61-90d)': {
    bg: 'bg-sky-50 border-sky-200',
    text: 'text-sky-700',
    dot: 'bg-sky-500',
    label: 'Watchlist (61-90d)',
  },
  'Healthy (>90d)': {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Healthy (>90d)',
  },
};

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const cfg = STYLE_MAP[status] || {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-700',
    dot: 'bg-slate-500',
    label: status,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${cfg.bg} ${cfg.text} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
