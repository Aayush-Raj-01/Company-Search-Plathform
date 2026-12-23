import { ChevronDown, LayoutGrid, List } from 'lucide-react';
import { SORT_OPTIONS } from '../lib/ranking.ts';
import type { SortMode, ViewMode } from '../types/company.ts';

interface ResultToolbarProps {
  totalRecords: number;
  filteredCount: number;
  hasFilters: boolean;
  isQueryActive: boolean;
  outcomeKind:
    | 'all'
    | 'matches'
    | 'too_long'
    | 'empty_after_normalization'
    | 'suffix_only'
    | 'common_only'
    | 'no_match';
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  canSwitchView: boolean;
  viewMode: ViewMode;
  onViewChange: (mode: ViewMode) => void;
  pageStart: number;
  pageEnd: number;
}

export function ResultToolbar({
  totalRecords,
  filteredCount,
  hasFilters,
  isQueryActive,
  outcomeKind,
  sortMode,
  onSortChange,
  canSwitchView,
  viewMode,
  onViewChange,
  pageStart,
  pageEnd,
}: ResultToolbarProps) {
  let summary = '';
  if (outcomeKind === 'too_long') {
    summary = 'Query exceeds the 256-character limit.';
  } else if (outcomeKind === 'empty_after_normalization') {
    summary = 'No searchable text in query.';
  } else if (outcomeKind === 'suffix_only' || outcomeKind === 'common_only') {
    summary = 'Add a distinctive company name word to search.';
  } else if (outcomeKind === 'no_match') {
    summary = 'No matching companies.';
  } else if (outcomeKind === 'all') {
    summary = hasFilters
      ? `${filteredCount} ${filteredCount === 1 ? 'company' : 'companies'} after filtering`
      : `Showing all ${totalRecords} companies`;
  } else {
    summary = hasFilters
      ? `${filteredCount} ${filteredCount === 1 ? 'result' : 'results'} after filtering`
      : `${filteredCount} ${filteredCount === 1 ? 'company' : 'companies'} found`;
  }

  const showRange =
    (outcomeKind === 'all' || outcomeKind === 'matches') && filteredCount > 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5">
      <div className="min-w-0">
        <p
          aria-live="polite"
          aria-atomic="true"
          className="text-[13.5px] font-medium tabular-nums text-[var(--color-text-secondary)]"
        >
          {summary}
          {showRange && (
            <span className="ml-1.5 font-normal text-[var(--color-text-muted)]">
              ({pageStart}–{pageEnd} of {filteredCount})
            </span>
          )}
        </p>
        <p className="mt-0.5 text-[12px] text-[var(--color-text-muted)]">
          Exact CIN and name rank first, followed by former names, word-order, and typo-tolerant matches.
        </p>
      </div>

      {showRange && (
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="result-sort-select"
              className="text-[12px] font-medium text-[var(--color-text-muted)]"
            >
              Sort
            </label>
            <div className="relative">
              <select
                id="result-sort-select"
                value={sortMode}
                onChange={(e) => onSortChange(e.target.value as SortMode)}
                className="h-8 min-w-[168px] appearance-none rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] pl-2.5 pr-7 text-[12.5px] font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-text-muted)]"
              >
                {SORT_OPTIONS.filter(
                  (opt) => !opt.requiresQuery || isQueryActive,
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
            </div>
          </div>

          {canSwitchView && (
            <div
              role="group"
              aria-label="Result view"
              className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'line'}
                onClick={() => onViewChange('line')}
                className={`interactive-press inline-flex h-[28px] items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[12px] font-medium ${
                  viewMode === 'line'
                    ? 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-input)]'
                    : 'border border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Line</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'card'}
                onClick={() => onViewChange('card')}
                className={`interactive-press inline-flex h-[28px] items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[12px] font-medium ${
                  viewMode === 'card'
                    ? 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-input)]'
                    : 'border border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Card</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
