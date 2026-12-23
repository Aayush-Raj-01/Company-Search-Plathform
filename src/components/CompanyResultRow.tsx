import {
  displayOrDash,
  formatIncorporatedDate,
  formatPaidUpCapital,
} from '../lib/formatters.ts';
import { getStatusBarColor } from '../lib/motion.ts';
import type { DisplayItem } from '../hooks/useCompanySearch.ts';
import { HighlightedText } from './HighlightedText.tsx';
import { StatusBadge } from './StatusBadge.tsx';

interface CompanyResultRowProps {
  item: DisplayItem;
  rowIndex: number;
  isSelected: boolean;
  onSelect: (item: DisplayItem, triggerEl: HTMLElement | null) => void;
  onArrowNav: (rowIndex: number, direction: 'up' | 'down') => void;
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

export function CompanyResultRow({
  item,
  rowIndex,
  isSelected,
  onSelect,
  onArrowNav,
}: CompanyResultRowProps) {
  const { company, match } = item;
  const matchedOldName = match?.matchedField === 'oldName';
  const barColor = getStatusBarColor(company.status);

  return (
    <tr
      tabIndex={0}
      data-flip-id={company.id}
      data-result-item
      data-result-index={rowIndex}
      aria-selected={isSelected || undefined}
      onClick={(e) => onSelect(item, e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item, e.currentTarget);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          onArrowNav(rowIndex, 'down');
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          onArrowNav(rowIndex, 'up');
        }
      }}
      style={{
        boxShadow: isSelected
          ? `inset 3px 0 0 ${barColor}`
          : undefined,
      }}
      className={`company-row group cursor-pointer ${
        isSelected ? 'bg-[var(--color-brand-soft)]/35' : ''
      }`}
    >
      <td className="relative border-b border-[var(--color-border-subtle)] py-2.5 pl-4 pr-3 align-top group-last:border-b-0">
        <span
          aria-hidden="true"
          style={{ backgroundColor: barColor }}
          className="absolute inset-y-2.5 left-1 w-[3px] rounded-full opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        />
        <div className="space-y-0.5">
          <div className="row-primary text-[13.5px] font-semibold leading-[1.38] text-[var(--color-text)]">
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
            <div className="row-muted text-[12px] leading-[1.35] text-[var(--color-text-muted)]">
              <span className="row-primary font-medium text-[var(--color-text-secondary)]">
                {matchedOldName ? 'Previously: ' : 'Formerly: '}
              </span>
              <HighlightedText
                text={company.oldName}
                ranges={matchedOldName ? match.oldNameHighlights : []}
              />
            </div>
          )}

          {match && (
            <div className="pt-0.5">
              <span
                className={`row-match-pill inline-flex items-center rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-[11px] font-medium leading-[1.15] transition-colors ${getLabelStyle(match.label)}`}
              >
                {match.label}
              </span>
            </div>
          )}
        </div>
      </td>

      <td className="whitespace-nowrap border-b border-[var(--color-border-subtle)] px-3 py-2.5 align-top group-last:border-b-0">
        <span className="cin-code row-primary block text-[12px] font-medium leading-[1.48] text-[var(--color-text)]">
          {company.companyNumber ? (
            <HighlightedText
              text={company.companyNumber}
              ranges={match?.numberHighlights ?? []}
            />
          ) : (
            displayOrDash('')
          )}
        </span>
      </td>

      <td className="row-muted whitespace-nowrap border-b border-[var(--color-border-subtle)] px-3 py-2.5 align-top text-[12.5px] leading-[1.44] tabular-nums text-[var(--color-text-secondary)] group-last:border-b-0">
        {formatIncorporatedDate(company.incorporated)}
      </td>

      <td className="row-muted whitespace-nowrap border-b border-[var(--color-border-subtle)] px-3 py-2.5 align-top text-[12.5px] leading-[1.44] text-[var(--color-text-secondary)] group-last:border-b-0">
        {displayOrDash(company.state)}
      </td>

      <td className="row-primary whitespace-nowrap border-b border-[var(--color-border-subtle)] px-3 py-2.5 text-right align-top text-[12.5px] font-medium leading-[1.44] tabular-nums text-[var(--color-text)] group-last:border-b-0">
        {formatPaidUpCapital(
          company.paidUpCapitalInr,
          company.rawPaidUpCapitalInr,
        )}
      </td>

      <td className="whitespace-nowrap border-b border-[var(--color-border-subtle)] py-2.5 pl-3 pr-4 align-top group-last:border-b-0">
        <StatusBadge status={company.status} />
      </td>
    </tr>
  );
}
