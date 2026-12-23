import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Calendar,
  Hash,
  IndianRupee,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { DisplayItem } from '../hooks/useCompanySearch.ts';
import {
  Flip,
  gsap,
  MOTION,
  prefersReducedMotion,
  useGSAP,
} from '../lib/motion.ts';
import type { SortMode, ViewMode } from '../types/company.ts';
import { CompanyResultCard } from './CompanyResultCard.tsx';
import { CompanyResultRow } from './CompanyResultRow.tsx';

interface CompanyResultsProps {
  items: DisplayItem[];
  viewMode: ViewMode;
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  resultSignature: string;
  selectedId: string | null;
  onSelect: (item: DisplayItem, triggerEl: HTMLElement | null) => void;
  onFocusSearch: () => void;
  pendingFlipRef: React.MutableRefObject<Flip.FlipState | null>;
}

interface SortHeaderProps {
  label: string;
  icon: typeof Building2;
  sortMode: SortMode;
  ascMode: SortMode;
  descMode?: SortMode;
  align?: 'left' | 'right';
  onSortChange: (mode: SortMode) => void;
}

function SortableHeaderButton({
  label,
  icon: Icon,
  sortMode,
  ascMode,
  descMode,
  align = 'left',
  onSortChange,
}: SortHeaderProps) {
  const isAsc = sortMode === ascMode;
  const isDesc = descMode !== undefined && sortMode === descMode;
  const isActive = isAsc || isDesc;

  const handleClick = () => {
    if (descMode !== undefined) {
      onSortChange(isAsc ? descMode : ascMode);
    } else {
      onSortChange(ascMode);
    }
  };

  const SortIcon = isAsc ? ArrowUp : isDesc ? ArrowDown : ArrowUpDown;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`group flex w-full items-center gap-2 rounded-full px-1.5 py-0.5 text-[11.5px] font-semibold tracking-[0.015em] transition-colors ${
        align === 'right' ? 'justify-between' : 'justify-between'
      } ${
        isActive
          ? 'text-[var(--color-text)]'
          : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
      }`}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <Icon
          className={`h-3.5 w-3.5 shrink-0 ${
            isActive
              ? 'text-[var(--color-brand-soft-text)]'
              : 'text-[var(--color-text-muted)] group-hover:text-[var(--color-text)]'
          }`}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
      </span>
      <SortIcon
        className={`h-3 w-3 shrink-0 transition-opacity ${
          isActive
            ? 'text-[var(--color-brand-soft-text)] opacity-100'
            : 'text-[var(--color-text-muted)] opacity-55 group-hover:opacity-100'
        }`}
        aria-hidden="true"
      />
    </button>
  );
}

export function CompanyResults({
  items,
  viewMode,
  sortMode,
  onSortChange,
  resultSignature,
  selectedId,
  onSelect,
  onFocusSearch,
  pendingFlipRef,
}: CompanyResultsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevViewRef = useRef<ViewMode>(viewMode);
  const prevSigRef = useRef<string>(resultSignature);

  // Flip transition when switching between Line and Card views
  useLayoutEffect(() => {
    const viewChanged = prevViewRef.current !== viewMode;
    prevViewRef.current = viewMode;

    if (!viewChanged) return;
    const flipState = pendingFlipRef.current;
    pendingFlipRef.current = null;

    const container = containerRef.current;
    if (!container || prefersReducedMotion() || !flipState) return;

    const targets = container.querySelectorAll<HTMLElement>('[data-flip-id]');
    if (targets.length === 0) return;

    Flip.from(flipState, {
      targets,
      duration: 0.3,
      ease: MOTION.easeOut,
      simple: true,
      scale: true,
      fade: true,
      clearProps: 'transform,opacity',
    });
  }, [viewMode, pendingFlipRef]);

  // Short staggered fade & rise for new results (interrupts old tweens during fast typing)
  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return;

      const sigChanged = prevSigRef.current !== resultSignature;
      prevSigRef.current = resultSignature;
      if (!sigChanged || prefersReducedMotion()) return;

      const targets = container.querySelectorAll<HTMLElement>('[data-result-item]');
      if (targets.length === 0) return;

      gsap.killTweensOf(targets);
      gsap.fromTo(
        targets,
        { opacity: 0, y: 8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.22,
          ease: MOTION.easeOut,
          stagger: Math.min(0.014, 0.2 / targets.length),
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      );
    },
    { scope: containerRef, dependencies: [resultSignature] },
  );

  const handleDesktopArrowNav = useCallback(
    (index: number, direction: 'up' | 'down') => {
      const nextIdx = direction === 'down' ? index + 1 : index - 1;
      if (nextIdx < 0) {
        onFocusSearch();
        return;
      }
      const next = containerRef.current?.querySelector<HTMLElement>(
        `tr[data-result-index="${nextIdx}"]`,
      );
      next?.focus();
    },
    [onFocusSearch],
  );

  const handleCardArrowNav = useCallback(
    (index: number, direction: 'up' | 'down') => {
      const nextIdx = direction === 'down' ? index + 1 : index - 1;
      if (nextIdx < 0) {
        onFocusSearch();
        return;
      }
      const next = containerRef.current?.querySelector<HTMLElement>(
        `button[data-result-card-index="${nextIdx}"]`,
      );
      next?.focus();
    },
    [onFocusSearch],
  );

  const isNameActive = sortMode === 'name_asc' || sortMode === 'name_desc';
  const isCinActive = sortMode === 'cin_asc' || sortMode === 'cin_desc';
  const isIncActive =
    sortMode === 'incorporated_desc' || sortMode === 'incorporated_asc';
  const isStateActive = sortMode === 'state_asc' || sortMode === 'state_desc';
  const isCapActive = sortMode === 'capital_desc' || sortMode === 'capital_asc';

  return (
    <div ref={containerRef} data-results-container data-view-mode={viewMode}>
      {viewMode === 'line' ? (
        <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-input)]">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-left">
              <thead>
                <tr>
                  <th
                    scope="col"
                    aria-sort={
                      sortMode === 'name_asc'
                        ? 'ascending'
                        : sortMode === 'name_desc'
                          ? 'descending'
                          : 'none'
                    }
                    className={`w-[33%] rounded-l-full border-r border-[var(--color-border)] py-2 pl-2.5 pr-2 transition-colors ${
                      isNameActive
                        ? 'bg-[var(--color-brand-soft)]'
                        : 'bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    <SortableHeaderButton
                      label="Company"
                      icon={Building2}
                      sortMode={sortMode}
                      ascMode="name_asc"
                      descMode="name_desc"
                      onSortChange={onSortChange}
                    />
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortMode === 'cin_asc'
                        ? 'ascending'
                        : sortMode === 'cin_desc'
                          ? 'descending'
                          : 'none'
                    }
                    className={`w-[19%] border-r border-[var(--color-border)] px-2 py-2 transition-colors ${
                      isCinActive
                        ? 'bg-[var(--color-brand-soft)]'
                        : 'bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    <SortableHeaderButton
                      label="Company No."
                      icon={Hash}
                      sortMode={sortMode}
                      ascMode="cin_asc"
                      descMode="cin_desc"
                      onSortChange={onSortChange}
                    />
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortMode === 'incorporated_asc'
                        ? 'ascending'
                        : sortMode === 'incorporated_desc'
                          ? 'descending'
                          : 'none'
                    }
                    className={`w-[12%] border-r border-[var(--color-border)] px-2 py-2 transition-colors ${
                      isIncActive
                        ? 'bg-[var(--color-brand-soft)]'
                        : 'bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    <SortableHeaderButton
                      label="Incorporated"
                      icon={Calendar}
                      sortMode={sortMode}
                      ascMode="incorporated_desc"
                      descMode="incorporated_asc"
                      onSortChange={onSortChange}
                    />
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortMode === 'state_asc'
                        ? 'ascending'
                        : sortMode === 'state_desc'
                          ? 'descending'
                          : 'none'
                    }
                    className={`w-[12%] border-r border-[var(--color-border)] px-2 py-2 transition-colors ${
                      isStateActive
                        ? 'bg-[var(--color-brand-soft)]'
                        : 'bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    <SortableHeaderButton
                      label="State"
                      icon={MapPin}
                      sortMode={sortMode}
                      ascMode="state_asc"
                      descMode="state_desc"
                      onSortChange={onSortChange}
                    />
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortMode === 'capital_asc'
                        ? 'ascending'
                        : sortMode === 'capital_desc'
                          ? 'descending'
                          : 'none'
                    }
                    className={`w-[12%] border-r border-[var(--color-border)] px-2 py-2 transition-colors ${
                      isCapActive
                        ? 'bg-[var(--color-brand-soft)]'
                        : 'bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    <SortableHeaderButton
                      label="Capital"
                      icon={IndianRupee}
                      sortMode={sortMode}
                      ascMode="capital_desc"
                      descMode="capital_asc"
                      align="right"
                      onSortChange={onSortChange}
                    />
                  </th>
                  <th
                    scope="col"
                    className="w-[12%] rounded-r-full bg-[var(--color-surface-subtle)] py-2 pl-2.5 pr-4 text-[11.5px] font-semibold tracking-[0.015em] text-[var(--color-text-secondary)]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)]"
                        aria-hidden="true"
                      />
                      <span>Status</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={6} className="h-1.5 p-0" aria-hidden="true" />
                </tr>
                {items.map((item, idx) => (
                  <CompanyResultRow
                    key={item.company.id}
                    item={item}
                    rowIndex={idx}
                    isSelected={selectedId === item.company.id}
                    onSelect={onSelect}
                    onArrowNav={handleDesktopArrowNav}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item, idx) => (
            <CompanyResultCard
              key={item.company.id}
              item={item}
              cardIndex={idx}
              isSelected={selectedId === item.company.id}
              onSelect={onSelect}
              onArrowNav={handleCardArrowNav}
            />
          ))}
        </div>
      )}
    </div>
  );
}
