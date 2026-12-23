import { Search, SlidersHorizontal, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Flip,
  gsap,
  MOTION,
  prefersReducedMotion,
} from '../lib/motion.ts';
import type { FilterOptions, FilterState } from '../types/company.ts';
import { MultiSelectFilter } from './MultiSelectFilter.tsx';

interface SearchFiltersProps {
  options: FilterOptions;
  filters: FilterState;
  hasQuery: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onToggleState: (value: string) => void;
  onToggleStatus: (value: string) => void;
  onSetStates: (values: string[]) => void;
  onSetStatuses: (values: string[]) => void;
  onClearStates: () => void;
  onClearStatuses: () => void;
  onClearFilters: () => void;
  onClearAll: () => void;
  disabled?: boolean;
}

interface FilterChip {
  id: string;
  group: 'state' | 'status';
  label: string;
  value: string;
}

export function SearchFilters({
  options,
  filters,
  hasQuery,
  mobileOpen,
  onMobileOpenChange,
  onToggleState,
  onToggleStatus,
  onSetStates,
  onSetStatuses,
  onClearStates,
  onClearStatuses,
  onClearFilters,
  onClearAll,
  disabled = false,
}: SearchFiltersProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const chipsContainerRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const prevChipIdsRef = useRef<Set<string>>(new Set());
  const wasOpenRef = useRef(false);

  const [sheetMounted, setSheetMounted] = useState(false);
  const [mobileStateSearch, setMobileStateSearch] = useState('');

  const activeFilterCount = filters.states.length + filters.statuses.length;
  const showClearAll = activeFilterCount > 0 || hasQuery;

  const chips = useMemo<FilterChip[]>(() => {
    const list: FilterChip[] = [];
    for (const s of filters.states) {
      list.push({ id: `state:${s}`, group: 'state', label: 'State', value: s });
    }
    for (const st of filters.statuses) {
      list.push({
        id: `status:${st}`,
        group: 'status',
        label: 'Status',
        value: st,
      });
    }
    return list;
  }, [filters.states, filters.statuses]);

  const captureChipsFlip = useCallback(() => {
    if (prefersReducedMotion() || !chipsContainerRef.current) return;
    const nodes = chipsContainerRef.current.querySelectorAll('[data-chip-id]');
    if (nodes.length > 0) {
      flipStateRef.current = Flip.getState(nodes);
    }
  }, []);

  // Animate newly added chips popping in and surviving chips gliding into place
  useEffect(() => {
    const container = chipsContainerRef.current;
    const currentIds = new Set(chips.map((c) => c.id));
    const addedIds = new Set(
      [...currentIds].filter((id) => !prevChipIdsRef.current.has(id)),
    );
    prevChipIdsRef.current = currentIds;

    if (!container || prefersReducedMotion()) {
      flipStateRef.current = null;
      return;
    }

    const allNodes = Array.from(
      container.querySelectorAll<HTMLElement>('[data-chip-id]'),
    );
    const survivingNodes = allNodes.filter(
      (el) => !addedIds.has(el.dataset.chipId ?? ''),
    );
    const addedNodes = allNodes.filter((el) =>
      addedIds.has(el.dataset.chipId ?? ''),
    );

    if (flipStateRef.current && survivingNodes.length > 0) {
      gsap.killTweensOf(survivingNodes);
      gsap.set(survivingNodes, { opacity: 1 });
      Flip.from(flipStateRef.current, {
        targets: survivingNodes,
        duration: 0.22,
        ease: MOTION.easeOut,
        simple: true,
        clearProps: 'transform,opacity',
      });
    } else if (survivingNodes.length > 0) {
      gsap.set(survivingNodes, { opacity: 1, clearProps: 'transform' });
    }
    flipStateRef.current = null;

    if (addedNodes.length > 0) {
      gsap.killTweensOf(addedNodes);
      gsap.fromTo(
        addedNodes,
        { opacity: 0, scale: 0.88 },
        {
          opacity: 1,
          scale: 1,
          duration: 0.2,
          ease: MOTION.easePop,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      );
    }
  }, [chips]);

  // Mobile bottom sheet mount/unmount with GSAP slide + backdrop fade
  useEffect(() => {
    if (mobileOpen) {
      setSheetMounted(true);
      return;
    }
    if (!sheetMounted) return;

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (!sheet || !backdrop || prefersReducedMotion()) {
      setSheetMounted(false);
      setMobileStateSearch('');
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setSheetMounted(false);
        setMobileStateSearch('');
      },
    });
    tl.to(
      sheet,
      { yPercent: 100, opacity: 0.6, duration: 0.2, ease: MOTION.easeIn },
      0,
    );
    tl.to(backdrop, { opacity: 0, duration: 0.18, ease: MOTION.easeIn }, 0);

    return () => {
      tl.kill();
    };
  }, [mobileOpen, sheetMounted]);

  useEffect(() => {
    if (!sheetMounted || !mobileOpen) {
      if (!mobileOpen && wasOpenRef.current) {
        wasOpenRef.current = false;
        triggerRef.current?.focus();
      }
      return;
    }

    wasOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (sheet && backdrop && !prefersReducedMotion()) {
      gsap.fromTo(
        backdrop,
        { opacity: 0 },
        { opacity: 1, duration: 0.2, ease: MOTION.easeOut },
      );
      gsap.fromTo(
        sheet,
        { yPercent: 100, opacity: 0.8 },
        { yPercent: 0, opacity: 1, duration: 0.26, ease: MOTION.easeOut },
      );
      const rows = sheet.querySelectorAll<HTMLElement>('[data-sheet-option]');
      if (rows.length > 0) {
        gsap.fromTo(
          rows,
          { opacity: 0, y: 5 },
          {
            opacity: 1,
            y: 0,
            duration: 0.18,
            ease: MOTION.easeOut,
            stagger: Math.min(0.014, 0.16 / rows.length),
            delay: 0.06,
            clearProps: 'transform',
          },
        );
      }
    }

    const firstFocusable = sheet?.querySelector<HTMLElement>(
      'button, select, input, [tabindex]:not([tabindex="-1"])',
    );
    firstFocusable?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && sheet) {
        const focusables = Array.from(
          sheet.querySelectorAll<HTMLElement>(
            'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sheetMounted, mobileOpen]);

  const filteredMobileStates = useMemo(() => {
    const q = mobileStateSearch.trim().toLowerCase();
    if (!q) return options.states;
    return options.states.filter((opt) =>
      opt.label.toLowerCase().includes(q),
    );
  }, [options.states, mobileStateSearch]);

  const removeChip = (chip: FilterChip) => {
    captureChipsFlip();
    if (chip.group === 'state') {
      onToggleState(chip.value);
    } else {
      onToggleStatus(chip.value);
    }
  };

  return (
    <div className="space-y-2">
      {/* Desktop / Tablet multi-select toolbar */}
      <div className="hidden flex-wrap items-center gap-2 sm:flex">
        <span className="mr-0.5 text-[12px] font-medium text-[var(--color-text-muted)]">
          Filter:
        </span>

        <MultiSelectFilter
          label="State"
          options={options.states}
          selected={filters.states}
          searchable
          disabled={disabled}
          onToggle={(v) => {
            captureChipsFlip();
            onToggleState(v);
          }}
          onSelectAll={(vals) => {
            captureChipsFlip();
            onSetStates(vals);
          }}
          onClear={() => {
            captureChipsFlip();
            onClearStates();
          }}
        />

        <MultiSelectFilter
          label="Status"
          options={options.statuses}
          selected={filters.statuses}
          disabled={disabled}
          onToggle={(v) => {
            captureChipsFlip();
            onToggleStatus(v);
          }}
          onSelectAll={(vals) => {
            captureChipsFlip();
            onSetStatuses(vals);
          }}
          onClear={() => {
            captureChipsFlip();
            onClearStatuses();
          }}
        />

        {showClearAll && (
          <button
            type="button"
            onClick={() => {
              captureChipsFlip();
              onClearAll();
            }}
            className="interactive-press ml-auto inline-flex h-9 items-center rounded-[var(--radius-md)] px-2.5 text-[12.5px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Mobile filter trigger row */}
      <div className="flex items-center gap-2 sm:hidden">
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          onClick={() => onMobileOpenChange(true)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-filter-sheet"
          className="interactive-press inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 text-[13.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-brand)] px-1.5 text-[11.5px] font-semibold tabular-nums text-[var(--color-brand-contrast)]">
              {activeFilterCount}
            </span>
          )}
        </button>

        {showClearAll && (
          <button
            type="button"
            onClick={() => {
              captureChipsFlip();
              onClearAll();
            }}
            className="interactive-press ml-auto inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] px-3 text-[13px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Active removable filter chips */}
      {chips.length > 0 && (
        <div
          ref={chipsContainerRef}
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Active filters"
        >
          {chips.map((chip) => (
            <span
              key={chip.id}
              data-chip-id={chip.id}
              className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-brand-soft-border)] bg-[var(--color-brand-soft)] py-0.5 pl-2.5 pr-1 text-[12px] font-medium text-[var(--color-brand-soft-text)]"
            >
              <span>
                {chip.label}: {chip.value}
              </span>
              <button
                type="button"
                onClick={() => removeChip(chip)}
                aria-label={`Remove ${chip.label.toLowerCase()} filter ${chip.value}`}
                className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-[var(--radius-sm)] transition-colors hover:bg-[var(--color-brand-soft-hover)] sm:min-h-[22px] sm:min-w-[22px]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Mobile bottom sheet */}
      {sheetMounted && (
        <div className="fixed inset-0 z-50 sm:hidden">
          <div
            ref={backdropRef}
            className="fixed inset-0 bg-[var(--color-overlay)]"
            aria-hidden="true"
            onClick={() => onMobileOpenChange(false)}
          />
          <div
            ref={sheetRef}
            id="mobile-filter-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filter-sheet-title"
            className="fixed inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-[14px] border-t border-[var(--color-border)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-sheet)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-5 py-3.5">
              <h2
                id="mobile-filter-sheet-title"
                className="text-[16px] font-semibold text-[var(--color-text)]"
              >
                Filter companies
              </h2>
              <button
                type="button"
                onClick={() => onMobileOpenChange(false)}
                aria-label="Close filters"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Status checkboxes */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[var(--color-text)]">
                    Company status
                  </span>
                  <div className="flex items-center gap-3 text-[12.5px]">
                    <button
                      type="button"
                      onClick={() =>
                        onSetStatuses(options.statuses.map((o) => o.value))
                      }
                      className="font-medium text-[var(--color-text)] hover:underline"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={onClearStatuses}
                      disabled={filters.statuses.length === 0}
                      className="font-medium text-[var(--color-text-muted)] disabled:opacity-40"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  {options.statuses.map((opt) => {
                    const checked = filters.statuses.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        data-sheet-option
                        className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 text-[14px] ${
                          checked
                            ? 'bg-[var(--color-brand-soft)]/60 text-[var(--color-text)]'
                            : 'text-[var(--color-text-secondary)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleStatus(opt.value)}
                            className="h-4 w-4 shrink-0 accent-[var(--color-brand)]"
                          />
                          <span className="truncate">{opt.label}</span>
                        </span>
                        <span className="text-[12.5px] tabular-nums text-[var(--color-text-muted)]">
                          {opt.count}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* State searchable checkboxes */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[var(--color-text)]">
                    State
                  </span>
                  <div className="flex items-center gap-3 text-[12.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        const next = new Set(filters.states);
                        for (const o of filteredMobileStates) next.add(o.value);
                        onSetStates([...next]);
                      }}
                      className="font-medium text-[var(--color-text)] hover:underline"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={onClearStates}
                      disabled={filters.states.length === 0}
                      className="font-medium text-[var(--color-text-muted)] disabled:opacity-40"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="relative mb-2">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={mobileStateSearch}
                    onChange={(e) => setMobileStateSearch(e.target.value)}
                    placeholder="Find state..."
                    aria-label="Find state options"
                    className="min-h-[42px] w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-inset)] pl-9 pr-3 text-[14px] text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)]"
                  />
                </div>
                <div className="space-y-1">
                  {filteredMobileStates.map((opt) => {
                    const checked = filters.states.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        data-sheet-option
                        className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 text-[14px] ${
                          checked
                            ? 'bg-[var(--color-brand-soft)]/60 text-[var(--color-text)]'
                            : 'text-[var(--color-text-secondary)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleState(opt.value)}
                            className="h-4 w-4 shrink-0 accent-[var(--color-brand)]"
                          />
                          <span className="truncate">{opt.label}</span>
                        </span>
                        <span className="text-[12.5px] tabular-nums text-[var(--color-text-muted)]">
                          {opt.count}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-[var(--color-border-subtle)] px-5 py-3.5">
              <button
                type="button"
                onClick={onClearFilters}
                disabled={activeFilterCount === 0}
                className="interactive-press inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[14px] font-medium text-[var(--color-text-secondary)] disabled:opacity-45"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => onMobileOpenChange(false)}
                className="interactive-press inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand)] px-4 text-[14px] font-medium text-[var(--color-brand-contrast)] hover:bg-[var(--color-brand-hover)]"
              >
                Show results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
