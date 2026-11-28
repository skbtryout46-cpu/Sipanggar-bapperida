import { AlertCircle, CheckCircle2, MinusCircle } from 'lucide-react';
import { RealizationStatus } from '../../types/budget';
import { getStatusLabel } from '../../utils/budgetAnalytics';

interface StatusBadgeProps {
  status: RealizationStatus;
  compact?: boolean;
}

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  if (status === 'baik') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Baik' : getStatusLabel(status)}</span>
      </span>
    );
  }

  if (status === 'rendah') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap shrink-0">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Rendah' : getStatusLabel(status)}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap shrink-0">
      <MinusCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? 'Belum (0%)' : getStatusLabel(status)}</span>
    </span>
  );
}
