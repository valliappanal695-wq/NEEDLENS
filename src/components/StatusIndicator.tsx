import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export function StatusIndicator({ status }: { status: string }) {
  const normalized = status.trim();

  if (['Normal', 'Nominal', 'Completed', 'Approved', 'Resolved', 'Active', 'Low'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  if (['Warning', 'Degraded', 'Moderate', 'Under Review', 'In Progress', 'Paused', 'Acknowledged'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  if (['At Risk', 'High', 'Proposed', 'Medium', 'Pending'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-orange-600" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  if (['Critical', 'Disrupted', 'Rejected', 'Disabled', 'New'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-red-600" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  if (['Running'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 whitespace-nowrap">
        <Info className="w-3.5 h-3.5 shrink-0 text-cyan-600" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      <Info className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
      <span>{normalized}</span>
    </span>
  );
}

export function statusAccentSurface(status: string): string {
  switch (status) {
    case 'Normal':
    case 'Nominal':
      return 'border-slate-200 bg-white';
    case 'Warning':
    case 'Degraded':
      return 'border-amber-300 bg-amber-50/40';
    case 'At Risk':
      return 'border-orange-300 bg-orange-50/40';
    case 'Critical':
    case 'Disrupted':
      return 'border-red-300 bg-red-50/50';
    default:
      return 'border-slate-200 bg-white';
  }
}
