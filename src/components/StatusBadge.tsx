import { CheckCircle2, Clock, AlertCircle, Sparkles, XCircle } from 'lucide-react';
import type { ReportStatus } from '../../shared/types';

const STATUS_MAP: Record<
  string,
  { style: string; icon: typeof Clock; label?: string }
> = {
  open: {
    style: 'bg-[#E7EFF6] text-[#315F83] border-[#C9DCEC]',
    icon: Clock,
  },
  matched: {
    style: 'bg-[#E5F0E3] text-[#236344] border-[#C5DEC1]',
    icon: Sparkles,
  },
  candidate: {
    style: 'bg-[#E5F0E3] text-[#236344] border-[#C5DEC1]',
    icon: Sparkles,
  },
  verification_pending: {
    style: 'bg-[#FFF1D6] text-[#805716] border-[#EED6A4]',
    icon: Clock,
  },
  verifying: {
    style: 'bg-[#FFF1D6] text-[#805716] border-[#EED6A4]',
    icon: Clock,
  },
  pending_answers: {
    style: 'bg-[#FFF1D6] text-[#805716] border-[#EED6A4]',
    icon: Clock,
  },
  under_review: {
    style: 'bg-[#E7EFF6] text-[#315F83] border-[#C9DCEC]',
    icon: AlertCircle,
  },
  approved_for_recovery: {
    style: 'bg-[#E5F0E3] text-[#236344] border-[#C5DEC1]',
    icon: CheckCircle2,
  },
  approved: {
    style: 'bg-[#E5F0E3] text-[#236344] border-[#C5DEC1]',
    icon: CheckCircle2,
  },
  code_issued: {
    style: 'bg-[#E7EFF6] text-[#315F83] border-[#C9DCEC]',
    icon: Sparkles,
    label: 'Ready for pickup',
  },
  recovered: {
    style: 'bg-[#D5EBAC] text-[#153F35] border-[#BDD88E]',
    icon: CheckCircle2,
  },
  completed: {
    style: 'bg-[#E5F0E3] text-[#236344] border-[#C5DEC1]',
    icon: CheckCircle2,
  },
  skipped: {
    style: 'bg-[#F0F2EB] text-[#617168] border-[#DDE2D8]',
    icon: Clock,
  },
  rejected: {
    style: 'bg-[#FCE8E6] text-[#A83232] border-[#F3C5C0]',
    icon: XCircle,
  },
  failed: {
    style: 'bg-[#FCE8E6] text-[#A83232] border-[#F3C5C0]',
    icon: XCircle,
  },
  expired: {
    style: 'bg-[#FCE8E6] text-[#A83232] border-[#F3C5C0]',
    icon: XCircle,
  },
  cancelled: {
    style: 'bg-[#FCE8E6] text-[#A83232] border-[#F3C5C0]',
    icon: XCircle,
  },
  closed: {
    style: 'bg-[#F0F2EB] text-[#617168] border-[#DDE2D8]',
    icon: Clock,
  },
};

export function StatusBadge({ status }: { status?: ReportStatus | string }) {
  const safeStatus = status || 'open';
  const entry = STATUS_MAP[safeStatus] || STATUS_MAP.open;
  const Icon = entry.icon;
  const label = entry.label || safeStatus.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${entry.style}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
