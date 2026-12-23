import { AlertCircle, FilterX, Info, SearchX } from 'lucide-react';
import { useRef } from 'react';
import { displayOrDash, formatIncorporatedDate } from '../lib/formatters.ts';
import { gsap, MOTION, prefersReducedMotion, useGSAP } from '../lib/motion.ts';
import type {
  CompanyRecord,
  FilterState,
  SearchOutcome,
  WeakCandidate,
} from '../types/company.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface EmptyStateProps {
  outcome: SearchOutcome;
  filters: FilterState;
  unfilteredCount: number;
  hasFilters: boolean;
  onClearSearch: () => void;
  onClearFilters: () => void;
  onClearAll: () => void;
  onSelectExampleQuery: (query: string) => void;
  onInspectCompany: (
    company: CompanyRecord,
    triggerEl: HTMLElement | null,
  ) => void;
}

const EXAMPLE_QUERIES = [
  'Udayan Healthcare Limited',
  'Everline Foods',
  'Girnar Infra India',
];

function CandidateList({
  title,
  note,
  items,
  isCinSuggestion,
  onInspectCompany,
}: {
  title: string;
  note: string;
  items: WeakCandidate[];
  isCinSuggestion: boolean;
  onInspectCompany: (
    company: CompanyRecord,
    triggerEl: HTMLElement | null,
  ) => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="mt-5 border-t border-[var(--color-border)] pt-5 text-left">
      <div className="mb-3">
        <h3 className="text-[13.5px] font-semibold text-[var(--color-text)]">
          {title}
        </h3>
        <p className="mt-0.5 text-[12.5px] text-[var(--color-text-muted)]">
          {note}
        </p>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <button
            key={item.company.id}
            type="button"
            onClick={(e) => onInspectCompany(item.company, e.currentTarget)}
            className={`interactive-press min-h-[44px] w-full rounded-[var(--radius-md)] border px-3.5 py-3 text-left ${
              isCinSuggestion
                ? 'border-[var(--color-warning-border)] bg-[var(--color-warning-bg)]/60 hover:bg-[var(--color-warning-bg)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface-hover)] hover:border-[var(--color-border-strong)]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="break-words text-[14px] font-semibold text-[var(--color-text)]">
                  {displayOrDash(item.company.name)}
                </div>
                {item.company.oldName && (
                  <div className="mt-0.5 text-[12.5px] text-[var(--color-text-muted)]">
                    Formerly: {item.company.oldName}
                  </div>
                )}
              </div>
              <StatusBadge status={item.company.status} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--color-text-secondary)]">
              <span className="cin-code font-medium text-[var(--color-text)]">
                {displayOrDash(item.company.companyNumber)}
              </span>
              <span className="tabular-nums">
                {formatIncorporatedDate(item.company.incorporated)}
              </span>
              <span>{displayOrDash(item.company.state)}</span>
            </div>
            <div className="mt-1 text-[12px] text-[var(--color-text-muted)]">
              {item.reason}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  outcome,
  filters,
  unfilteredCount,
  hasFilters,
  onClearSearch,
  onClearFilters,
  onClearAll,
  onSelectExampleQuery,
  onInspectCompany,
}: EmptyStateProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!rootRef.current || prefersReducedMotion()) return;
      gsap.fromTo(
        rootRef.current,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION.base,
          ease: MOTION.easeOut,
          clearProps: 'transform',
        },
      );
    },
    {
      scope: rootRef,
      dependencies: [
        outcome.kind,
        outcome.query,
        filters.states.join(','),
        filters.statuses.join(','),
      ],
    },
  );

  if (outcome.kind === 'too_long') {
    return (
      <div
        ref={rootRef}
        className="rounded-[var(--radius-lg)] border border-[var(--color-danger-border)] bg-[var(--color-surface)] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3.5">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-danger-text)]"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                That search is unusually long
              </h2>
              <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-[var(--color-text-muted)]">
                Your input is{' '}
                <span className="font-medium tabular-nums text-[var(--color-text)]">
                  {outcome.query.length}
                </span>{' '}
                characters, which exceeds the{' '}
                <span className="tabular-nums">{outcome.maxQueryLength}</span>
                -character limit. Shorten it to just the company name or company
                number so we can run matching accurately.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearSearch}
              className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[13.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] sm:min-h-[38px]"
            >
              Clear search
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (outcome.kind === 'empty_after_normalization') {
    return (
      <div
        ref={rootRef}
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3.5">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Enter a company name or number
              </h2>
              <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-[var(--color-text-muted)]">
                Your search contained only punctuation or symbols, so there are
                no letters or digits to match. Try entering part of a company
                name, previous name, or CIN.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearSearch}
              className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[13.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] sm:min-h-[38px]"
            >
              Clear search
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (outcome.kind === 'suffix_only' || outcome.kind === 'common_only') {
    const isSuffix = outcome.kind === 'suffix_only';
    return (
      <div
        ref={rootRef}
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3.5">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text)]"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Add a distinctive word to narrow the search
              </h2>
              <p className="mt-1 max-w-[62ch] text-[14px] leading-relaxed text-[var(--color-text-muted)]">
                {isSuffix ? (
                  <>
                    Legal suffixes like{' '}
                    <span className="font-medium text-[var(--color-text)]">
                      “{outcome.query.trim()}”
                    </span>{' '}
                    appear on too many records to return a useful match on their
                    own. Add a distinctive company name word or enter its CIN.
                  </>
                ) : (
                  <>
                    <span className="font-medium text-[var(--color-text)]">
                      “{outcome.query.trim()}”
                    </span>{' '}
                    is too common to search on its own. Add a distinctive
                    company name word (for example, the brand or sector) or
                    enter its CIN.
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[12.5px] text-[var(--color-text-muted)]">
                Try:
              </span>
              {EXAMPLE_QUERIES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => onSelectExampleQuery(example)}
                  className="interactive-press inline-flex min-h-[40px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[12.5px] font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-brand)] hover:text-[var(--color-text)] sm:min-h-[32px]"
                >
                  {example}
                </button>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={onClearSearch}
                className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] px-2 text-[13px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] sm:min-h-[34px]"
              >
                Clear search
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (hasFilters && (outcome.kind === 'all' || outcome.kind === 'matches')) {
    const activeLabels = [
      filters.states.length > 0
        ? `State: ${filters.states.join(', ')}`
        : null,
      filters.statuses.length > 0
        ? `Status: ${filters.statuses.join(', ')}`
        : null,
    ].filter(Boolean);

    return (
      <div
        ref={rootRef}
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3.5">
          <FilterX
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                No companies match with the selected filters
              </h2>
              <p className="mt-1 max-w-[64ch] text-[14px] leading-relaxed text-[var(--color-text-muted)]">
                {outcome.kind === 'matches' ? (
                  <>
                    <span className="font-semibold tabular-nums text-[var(--color-text)]">
                      {unfilteredCount}
                    </span>{' '}
                    {unfilteredCount === 1
                      ? 'company matches'
                      : 'companies match'}{' '}
                    <span className="font-medium text-[var(--color-text)]">
                      “{outcome.query.trim()}”
                    </span>{' '}
                    without filters, but none match{' '}
                    <span className="font-medium text-[var(--color-text)]">
                      {activeLabels.join(' and ')}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    No companies in this dataset match{' '}
                    <span className="font-medium text-[var(--color-text)]">
                      {activeLabels.join(' and ')}
                    </span>
                    .
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onClearFilters}
                className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] bg-[var(--color-brand)] px-4 text-[13.5px] font-medium text-[var(--color-brand-contrast)] hover:bg-[var(--color-brand-hover)] sm:min-h-[38px]"
              >
                Clear filters
              </button>
              {outcome.kind === 'matches' && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[13.5px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] sm:min-h-[38px]"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
    >
      <div className="flex items-start gap-3.5">
        <SearchX
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
              No matching companies found
            </h2>
            <p className="mt-1 break-words text-[14px] leading-relaxed text-[var(--color-text-muted)]">
              We couldn’t find a company matching{' '}
              <span className="font-medium text-[var(--color-text)]">
                “{outcome.query.trim()}”
              </span>
              .
            </p>
          </div>

          <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-[var(--color-text-secondary)]">
            <li>Check for spelling mistakes or try fewer words.</li>
            <li>Search using the company’s previous or former name.</li>
            <li>
              Enter the 21-character company number (CIN), or at least 2
              characters of it.
            </li>
            {hasFilters && <li>Remove one or more active filters.</li>}
          </ul>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClearSearch}
              className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[13.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] sm:min-h-[38px]"
            >
              Clear search
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] px-3 text-[13px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] sm:min-h-[38px]"
              >
                Clear filters
              </button>
            )}
          </div>

          <CandidateList
            title="Did you mean this company number?"
            note="Shown separately because one wrong character can identify a different legal entity. Verify carefully before using."
            items={outcome.didYouMeanNumbers}
            isCinSuggestion
            onInspectCompany={onInspectCompany}
          />

          <CandidateList
            title="Possible matches (not confirmed results)"
            note="These companies share partial spelling similarity with your search, but did not meet full matching rules."
            items={outcome.weakCandidates}
            isCinSuggestion={false}
            onInspectCompany={onInspectCompany}
          />
        </div>
      </div>
    </div>
  );
}
