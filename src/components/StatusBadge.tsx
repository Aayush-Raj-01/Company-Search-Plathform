import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { MISSING_VALUE_LABEL } from '../lib/formatters.ts';

interface StatusBadgeProps {
  status: string;
}

interface StatusStyle {
  bg: string;
  border: string;
  text: string;
  icon: typeof CheckCircle2;
}

function getStatusStyle(status: string): StatusStyle {
  switch (status.trim().toLowerCase()) {
    case 'active':
      return {
        bg: 'var(--color-status-active-bg)',
        border: 'var(--color-status-active-border)',
        text: 'var(--color-status-active-text)',
        icon: CheckCircle2,
      };
    case 'strike off':
      return {
        bg: 'var(--color-status-strike-bg)',
        border: 'var(--color-status-strike-border)',
        text: 'var(--color-status-strike-text)',
        icon: XCircle,
      };
    case 'amalgamated':
      return {
        bg: 'var(--color-status-amalg-bg)',
        border: 'var(--color-status-amalg-border)',
        text: 'var(--color-status-amalg-text)',
        icon: GitMerge,
      };
    case 'under liquidation':
      return {
        bg: 'var(--color-status-liq-bg)',
        border: 'var(--color-status-liq-border)',
        text: 'var(--color-status-liq-text)',
        icon: AlertTriangle,
      };
    default:
      return {
        bg: 'var(--color-status-neutral-bg)',
        border: 'var(--color-status-neutral-border)',
        text: 'var(--color-status-neutral-text)',
        icon: MinusCircle,
      };
  }
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const trimmed = status.trim();
  if (!trimmed) {
    return (
      <span className="text-[13px] text-[var(--color-text-muted)]">
        {MISSING_VALUE_LABEL}
      </span>
    );
  }

  const style = getStatusStyle(trimmed);
  const Icon = style.icon;

  return (
    <span
      className="status-badge inline-flex items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-sm)] border px-2 py-0.5 text-[12px] font-medium leading-[1.35] transition-colors"
      style={{
        backgroundColor: style.bg,
        borderColor: style.border,
        color: style.text,
      }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{trimmed}</span>
    </span>
  );
}
