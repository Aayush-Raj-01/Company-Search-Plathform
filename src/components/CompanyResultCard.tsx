import { Calendar, MapPin } from 'lucide-react';
import {
  displayOrDash,
  formatIncorporatedDate,
  formatPaidUpCapital,
} from '../lib/formatters.ts';
import type { DisplayItem } from '../hooks/useCompanySearch.ts';
import { HighlightedText } from './HighlightedText.tsx';
import { StatusBadge } from './StatusBadge.tsx';

interface CompanyResultCardProps {
  item: DisplayItem;
  cardIndex: number;
  isSelected: boolean;
  onSelect: (item: DisplayItem, triggerEl: HTMLElement | null) => void;
  onArrowNav: (cardIndex: number, direction: 'up' | 'down') => void;
}

function getLabelStyle(label: string): string {
  if (label === 'Matched previous name' || label === 'Previous name') {
    return 'border-[var(--color-brand-soft-border)] bg-[var(--color-brand-soft)] text-[var(--color-brand-soft-text)]';
  }
  if (label === 'Close match, check spelling') {
    return 'border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]';
  }
  if (label === 'Company number match') {
    return 'border-[var(--color-status-amalg-border)] bg-[var(--color-status-amalg-bg)] text-[var(--color-status-amalg-text)]';
  }
  return 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]';
}

export function CompanyResultCard({
  item,
  cardIndex,
  isSelected,
  onSelect,
  onArrowNav,
}: CompanyResultCardProps) {
  const { company, match } = item;
  const matchedOldName = match?.matchedField === 'oldName';

  return (
    <button
      type="button"
      data-flip-id={company.id}
      data-result-item
      data-result-card-index={cardIndex}
      aria-pressed={isSelected || undefined}
      onClick={(e) => onSelect(item, e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          onArrowNav(cardIndex, 'down');
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          onArrowNav(cardIndex, 'up');
        }
      }}
      className={`company-card group flex min-h-[44px] w-full flex-col justify-between rounded-[var(--radius-lg)] border bg-[var(--color-surface)] p-4 text-left ${
        isSelected
          ? 'border-[var(--color-brand)] shadow-[inset_3px_0_0_var(--color-brand)]'
          : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
      }`}
    >
      <div className="flex w-full flex-1 flex-col gap-2.5">
        {/* Top row: status badge + match label */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={company.status} />
          {match && (
            <span
              className={`inline-flex items-center rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-[11px] font-medium leading-[1.15] ${getLabelStyle(match.label)}`}
            >
              {match.label}
            </span>
          )}
        </div>

        {/* Company identity & former name */}
        <div className="space-y-1">
          <div className="break-words text-[14.5px] font-semibold leading-[1.35] text-[var(--color-text)] group-hover:underline group-hover:decoration-[var(--color-border-strong)] group-hover:underline-offset-2">
            {company.name ? (
              <HighlightedText
                text={company.name}
                ranges={match?.nameHighlights ?? []}
              />
            ) : (
              displayOrDash('')
            )}
          </div>

          {company.oldName && (
            <div className="break-words text-[12px] leading-[1.35] text-[var(--color-text-muted)]">
              <span className="font-medium text-[var(--color-text-secondary)]">
                {matchedOldName ? 'Previously: ' : 'Formerly: '}
              </span>
              <HighlightedText
                text={company.oldName}
                ranges={matchedOldName ? match.oldNameHighlights : []}
              />
            </div>
          )}
        </div>

        {/* Two inset metadata tiles aligned flush across sibling cards */}
        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] px-2.5 py-2">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--color-text-muted)]">
              <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Incorporated</span>
            </div>
            <div className="mt-0.5 truncate text-[12.5px] font-semibold tabular-nums text-[var(--color-text)]">
              {formatIncorporatedDate(company.incorporated)}
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-inset)] px-2.5 py-2">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--color-text-muted)]">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>State</span>
            </div>
            <div className="mt-0.5 truncate text-[12.5px] font-semibold text-[var(--color-text)]">
              {displayOrDash(company.state)}
            </div>
          </div>
        </div>
      </div>

      {/* Footer row: CIN + Paid-up capital */}
      <div className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-2.5">
        <span className="cin-code min-w-0 truncate text-[12px] font-medium text-[var(--color-text-secondary)]">
          {company.companyNumber ? (
            <HighlightedText
              text={company.companyNumber}
              ranges={match?.numberHighlights ?? []}
            />
          ) : (
            displayOrDash('')
          )}
        </span>
        <span className="shrink-0 text-[12px] font-semibold tabular-nums text-[var(--color-text)]">
          {formatPaidUpCapital(
            company.paidUpCapitalInr,
            company.rawPaidUpCapitalInr,
          )}
        </span>
      </div>
    </button>
  );
}
