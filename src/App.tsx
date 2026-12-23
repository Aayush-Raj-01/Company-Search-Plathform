import { AlertTriangle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CompanyDetails } from './components/CompanyDetails.tsx';
import { CompanyResults } from './components/CompanyResults.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { ErrorState } from './components/ErrorState.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { LoadingState } from './components/LoadingState.tsx';
import { Pagination } from './components/Pagination.tsx';
import { ResultToolbar } from './components/ResultToolbar.tsx';
import { SearchBar } from './components/SearchBar.tsx';
import { SearchFilters } from './components/SearchFilters.tsx';
import { useCompanyData } from './hooks/useCompanyData.ts';
import {
  PAGE_SIZE,
  useCompanySearch,
  type DisplayItem,
} from './hooks/useCompanySearch.ts';
import { useTheme } from './hooks/useTheme.ts';
import { useViewMode } from './hooks/useViewMode.ts';
import {
  Flip,
  gsap,
  MOTION,
  prefersReducedMotion,
  useGSAP,
} from './lib/motion.ts';
import type { CompanyRecord, ViewMode } from './types/company.ts';

interface AppProps {
  datasetUrl?: string;
}

export function App({ datasetUrl }: AppProps = {}) {
  const { status, errorMessage, parseResult, index, filterOptions, retry } =
    useCompanyData(datasetUrl);
  const search = useCompanySearch(index, filterOptions);
  const { preference: themePreference, setPreference: setThemePreference } =
    useTheme();
  const { activeView, canSwitchView, setViewMode } = useViewMode();

  const appRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const resultsCrossfadeRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const pendingFlipRef = useRef<Flip.FlipState | null>(null);
  const prevDataStatusRef = useRef<'loading' | 'ready' | 'error'>(status);

  const [selectedItem, setSelectedItem] = useState<DisplayItem | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // First-load staggered entrance (header, heading/search, summary strip)
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const targets = appRef.current?.querySelectorAll<HTMLElement>(
        '.gsap-enter',
      );
      if (!targets || targets.length === 0) return;

      gsap.fromTo(
        targets,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION.base,
          ease: MOTION.easeOut,
          stagger: 0.055,
          clearProps: 'transform,opacity',
        },
      );
    },
    { scope: appRef },
  );

  // Crossfade from loading skeleton into ready results
  useEffect(() => {
    const prev = prevDataStatusRef.current;
    prevDataStatusRef.current = status;
    if (
      prev === 'loading' &&
      status === 'ready' &&
      resultsCrossfadeRef.current &&
      !prefersReducedMotion()
    ) {
      gsap.fromTo(
        resultsCrossfadeRef.current,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.24,
          ease: MOTION.easeOut,
          clearProps: 'transform,opacity',
        },
      );
    }
  }, [status]);

  const handleViewChange = useCallback(
    (nextView: ViewMode) => {
      if (nextView === activeView) return;
      if (!prefersReducedMotion()) {
        const nodes = appRef.current?.querySelectorAll('[data-flip-id]');
        if (nodes && nodes.length > 0) {
          pendingFlipRef.current = Flip.getState(nodes);
        }
      }
      setViewMode(nextView);
    },
    [activeView, setViewMode],
  );

  const closeDetails = useCallback(() => {
    setSelectedItem(null);
    const trigger = lastTriggerRef.current;
    lastTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      trigger.focus();
    }
  }, []);

  const openDetails = useCallback(
    (item: DisplayItem, triggerEl: HTMLElement | null) => {
      lastTriggerRef.current = triggerEl;
      setSelectedItem(item);
    },
    [],
  );

  const inspectWeakCandidate = useCallback(
    (company: CompanyRecord, triggerEl: HTMLElement | null) => {
      lastTriggerRef.current = triggerEl;
      setSelectedItem({ company, match: null });
    },
    [],
  );

  const focusSearchInput = useCallback(() => {
    const el = searchInputRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  const focusFirstResult = useCallback(() => {
    if (activeView === 'line') {
      const desktopRow = document.querySelector<HTMLElement>(
        'tr[data-result-index="0"]',
      );
      desktopRow?.focus();
      return;
    }
    const card = document.querySelector<HTMLElement>(
      'button[data-result-card-index="0"]',
    );
    card?.focus();
  }, [activeView]);

  // Global keyboard shortcuts: Ctrl/Cmd+K and Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        const active = document.activeElement;
        const isOtherFormControl =
          active instanceof HTMLElement &&
          active !== searchInputRef.current &&
          (active.tagName === 'TEXTAREA' ||
            active.tagName === 'SELECT' ||
            active.isContentEditable);
        if (isOtherFormControl) return;

        e.preventDefault();
        focusSearchInput();
        return;
      }

      if (e.key === 'Escape') {
        if (selectedItem) {
          e.preventDefault();
          closeDetails();
          return;
        }
        if (mobileFiltersOpen) {
          e.preventDefault();
          setMobileFiltersOpen(false);
          return;
        }
        if (search.inputValue.length > 0) {
          e.preventDefault();
          search.clearQuery();
          searchInputRef.current?.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedItem,
    mobileFiltersOpen,
    search,
    closeDetails,
    focusSearchInput,
  ]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      search.setPage(nextPage);
      resultsTopRef.current?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'start',
      });
    },
    [search],
  );

  const totalRecords = parseResult?.records.length ?? 0;
  const unusableCount = parseResult?.unusableRows.length ?? 0;
  const pageStart =
    search.filteredCount === 0 ? 0 : (search.page - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(search.page * PAGE_SIZE, search.filteredCount);

  const showResults =
    status === 'ready' &&
    (search.outcome.kind === 'all' || search.outcome.kind === 'matches') &&
    search.pageItems.length > 0;

  const resultSignature = [
    search.outcome.kind,
    search.debouncedQuery,
    search.filters.states.join(','),
    search.filters.statuses.join(','),
    search.sortMode,
    search.page,
  ].join('|');

  return (
    <div
      ref={appRef}
      className="flex min-h-screen flex-col bg-[var(--color-bg)] text-[var(--color-text)]"
    >
      <Header
        themePreference={themePreference}
        onThemeChange={setThemePreference}
      />

      <main className="mx-auto w-full max-w-[var(--container-max)] flex-1 px-4 pb-8 pt-4 sm:px-6 sm:pt-5">
        {/* Structured heading + search & filter bar */}
        <section
          aria-label="Company search controls"
          className="gsap-enter relative z-30 mb-4 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-input)] sm:px-5 sm:py-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div>
              <h1 className="text-balance text-[20px] font-semibold leading-[1.2] tracking-[-0.025em] text-[var(--color-text)] sm:text-[22px]">
                Find the right company. Even when the name isn’t exact.
              </h1>
              <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
                Search by registered name, previous name, or CIN company number.
              </p>
            </div>
            {status === 'ready' && (
              <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-1 text-[12px] font-medium tabular-nums text-[var(--color-text-secondary)]">
                {totalRecords} records · {filterOptions.states.length} states
              </span>
            )}
          </div>

          <div className="mt-3.5 space-y-2.5">
            <SearchBar
              ref={searchInputRef}
              value={search.inputValue}
              onChange={search.setInputValue}
              onClear={search.clearQuery}
              onSubmit={() => {
                if (!search.isDebouncing) focusFirstResult();
              }}
              onArrowDown={focusFirstResult}
              isDebouncing={search.isDebouncing}
              disabled={status !== 'ready'}
            />

            <SearchFilters
              options={
                status === 'ready' ? search.facetedOptions : filterOptions
              }
              filters={search.filters}
              hasQuery={search.inputValue.trim().length > 0}
              mobileOpen={mobileFiltersOpen}
              onMobileOpenChange={setMobileFiltersOpen}
              onToggleState={search.toggleState}
              onToggleStatus={search.toggleStatus}
              onSetStates={search.setStates}
              onSetStatuses={search.setStatuses}
              onClearStates={search.clearStates}
              onClearStatuses={search.clearStatuses}
              onClearFilters={search.clearFilters}
              onClearAll={search.clearAll}
              disabled={status !== 'ready'}
            />
          </div>
        </section>

        {/* Data integrity notice if any CSV rows could not be parsed */}
        {status === 'ready' && unusableCount > 0 && (
          <div
            role="status"
            className="mb-3 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3.5 py-2 text-[12.5px] text-[var(--color-warning-text)]"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Loaded {totalRecords} valid{' '}
              {totalRecords === 1 ? 'record' : 'records'}. {unusableCount}{' '}
              malformed {unusableCount === 1 ? 'row' : 'rows'} in the CSV could
              not be used. See browser console for details.
            </span>
          </div>
        )}

        {/* Main Content Area */}
        <section
          ref={resultsTopRef}
          aria-label="Search results"
          className="scroll-mt-4"
        >
          {status === 'loading' && <LoadingState viewMode={activeView} />}

          {status === 'error' && (
            <ErrorState
              message={
                errorMessage ??
                'We could not load the company dataset right now.'
              }
              onRetry={retry}
            />
          )}

          {status === 'ready' && (
            <div ref={resultsCrossfadeRef}>
              <ResultToolbar
                totalRecords={totalRecords}
                filteredCount={search.filteredCount}
                hasFilters={search.hasFilters}
                isQueryActive={search.isQueryActive}
                outcomeKind={search.outcome.kind}
                sortMode={search.sortMode}
                onSortChange={search.setSortMode}
                canSwitchView={canSwitchView}
                viewMode={activeView}
                onViewChange={handleViewChange}
                pageStart={pageStart}
                pageEnd={pageEnd}
              />

              {showResults ? (
                <>
                  <CompanyResults
                    items={search.pageItems}
                    viewMode={activeView}
                    sortMode={search.sortMode}
                    onSortChange={search.setSortMode}
                    resultSignature={resultSignature}
                    selectedId={selectedItem?.company.id ?? null}
                    onSelect={openDetails}
                    onFocusSearch={focusSearchInput}
                    pendingFlipRef={pendingFlipRef}
                  />
                  <Pagination
                    page={search.page}
                    totalPages={search.totalPages}
                    totalItems={search.filteredCount}
                    pageStart={pageStart}
                    pageEnd={pageEnd}
                    onPageChange={handlePageChange}
                  />
                </>
              ) : (
                <EmptyState
                  outcome={search.outcome}
                  filters={search.filters}
                  unfilteredCount={search.unfilteredCount}
                  hasFilters={search.hasFilters}
                  onClearSearch={search.clearQuery}
                  onClearFilters={search.clearFilters}
                  onClearAll={search.clearAll}
                  onSelectExampleQuery={search.applySuggestionQuery}
                  onInspectCompany={inspectWeakCandidate}
                />
              )}
            </div>
          )}
        </section>
      </main>

      <Footer
        totalRecords={totalRecords}
        stateCount={filterOptions.states.length}
        statusCount={filterOptions.statuses.length}
      />

      <CompanyDetails item={selectedItem} onClose={closeDetails} />
    </div>
  );
}

export default App;
