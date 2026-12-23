import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyFilters,
  arraysEqual,
  deriveFacetedFilterOptions,
  hasActiveFilters,
  toggleFilterValue,
} from '../lib/filters.ts';
import { compareCompaniesBySort } from '../lib/ranking.ts';
import { evaluateSearch, type SearchIndex } from '../lib/searchEngine.ts';
import {
  buildUrlSearchParams,
  parseUrlSearchState,
} from '../lib/urlState.ts';
import type {
  CompanyRecord,
  FilterOptions,
  FilterState,
  SearchMatch,
  SearchOutcome,
  SortMode,
} from '../types/company.ts';
import { useDebounce } from './useDebounce.ts';

export const PAGE_SIZE = 20;
export const DEBOUNCE_MS = 300;

export interface DisplayItem {
  company: CompanyRecord;
  match: SearchMatch | null;
}

export interface UseCompanySearchResult {
  inputValue: string;
  debouncedQuery: string;
  isDebouncing: boolean;
  filters: FilterState;
  facetedOptions: FilterOptions;
  sortMode: SortMode;
  page: number;
  totalPages: number;
  pageItems: DisplayItem[];
  filteredCount: number;
  unfilteredCount: number;
  outcome: SearchOutcome;
  hasFilters: boolean;
  isQueryActive: boolean;
  setInputValue: (value: string) => void;
  clearQuery: () => void;
  toggleState: (state: string) => void;
  toggleStatus: (status: string) => void;
  setStates: (states: string[]) => void;
  setStatuses: (statuses: string[]) => void;
  clearStates: () => void;
  clearStatuses: () => void;
  clearFilters: () => void;
  clearAll: () => void;
  setSortMode: (mode: SortMode) => void;
  setPage: (page: number) => void;
  applySuggestionQuery: (value: string) => void;
}

const EMPTY_OPTIONS: FilterOptions = { states: [], statuses: [] };

export function useCompanySearch(
  index: SearchIndex | null,
  baseFilterOptions: FilterOptions = EMPTY_OPTIONS,
): UseCompanySearchResult {
  const initialUrl = useMemo(
    () =>
      parseUrlSearchState(
        typeof window === 'undefined' ? '' : window.location.search,
      ),
    [],
  );

  const [inputValue, setInputValueState] = useState(initialUrl.query);
  const [filters, setFilters] = useState<FilterState>({
    states: initialUrl.states,
    statuses: initialUrl.statuses,
  });
  const [userSort, setUserSort] = useState<SortMode | null>(initialUrl.sort);
  const [page, setPageState] = useState(initialUrl.page);

  const { debouncedValue: debouncedQuery, isPending: isDebouncing } =
    useDebounce(inputValue, DEBOUNCE_MS, true);

  // Reset to page 1 when query or filter selections change (preserving initial URL ?page=N)
  const prevCriteriaRef = useRef<{
    query: string;
    states: string[];
    statuses: string[];
  }>({
    query: initialUrl.query,
    states: initialUrl.states,
    statuses: initialUrl.statuses,
  });

  useEffect(() => {
    const prev = prevCriteriaRef.current;
    if (
      prev.query !== debouncedQuery ||
      !arraysEqual(prev.states, filters.states) ||
      !arraysEqual(prev.statuses, filters.statuses)
    ) {
      prevCriteriaRef.current = {
        query: debouncedQuery,
        states: filters.states,
        statuses: filters.statuses,
      };
      setPageState(1);
    }
  }, [debouncedQuery, filters.states, filters.statuses]);

  const isQueryActive = debouncedQuery.trim().length > 0;
  const sortMode: SortMode =
    userSort && (isQueryActive || userSort !== 'relevance')
      ? userSort
      : isQueryActive
        ? 'relevance'
        : 'name_asc';

  const outcome = useMemo<SearchOutcome>(() => {
    if (!index) {
      return {
        kind: 'all',
        query: debouncedQuery,
        normalizedQuery: '',
        matches: [],
        didYouMeanNumbers: [],
        weakCandidates: [],
        maxQueryLength: 256,
      };
    }
    return evaluateSearch(index, debouncedQuery);
  }, [index, debouncedQuery]);

  const hasFilters = hasActiveFilters(filters);

  const { allDisplayItems, unfilteredCount, facetedOptions } = useMemo(() => {
    if (!index) {
      return {
        allDisplayItems: [] as DisplayItem[],
        unfilteredCount: 0,
        facetedOptions: baseFilterOptions,
      };
    }

    if (outcome.kind === 'all') {
      const unfiltered = index.alphabetical;
      const facets = deriveFacetedFilterOptions(
        baseFilterOptions,
        unfiltered,
        (c) => c,
        filters,
      );
      const filtered = applyFilters(unfiltered, (c) => c, filters);
      const sorted =
        sortMode === 'name_asc' || sortMode === 'relevance'
          ? filtered
          : [...filtered].sort((a, b) =>
              compareCompaniesBySort(a, b, sortMode),
            );
      return {
        unfilteredCount: unfiltered.length,
        facetedOptions: facets,
        allDisplayItems: sorted.map((company) => ({ company, match: null })),
      };
    }

    if (outcome.kind === 'matches') {
      const unfiltered = outcome.matches;
      const facets = deriveFacetedFilterOptions(
        baseFilterOptions,
        unfiltered,
        (m) => m.company,
        filters,
      );
      const filtered = applyFilters(unfiltered, (m) => m.company, filters);
      const sorted =
        sortMode === 'relevance'
          ? filtered
          : [...filtered].sort((a, b) =>
              compareCompaniesBySort(a.company, b.company, sortMode),
            );

      return {
        unfilteredCount: unfiltered.length,
        facetedOptions: facets,
        allDisplayItems: sorted.map((match) => ({
          company: match.company,
          match,
        })),
      };
    }

    const emptyFacets = deriveFacetedFilterOptions(
      baseFilterOptions,
      [] as CompanyRecord[],
      (c) => c,
      filters,
    );
    return {
      allDisplayItems: [] as DisplayItem[],
      unfilteredCount: 0,
      facetedOptions: emptyFacets,
    };
  }, [index, baseFilterOptions, outcome, filters, sortMode]);

  const filteredCount = allDisplayItems.length;
  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (index && page !== safePage) {
      setPageState(safePage);
    }
  }, [index, page, safePage]);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return allDisplayItems.slice(start, start + PAGE_SIZE);
  }, [allDisplayItems, safePage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const defaultSort: SortMode = isQueryActive ? 'relevance' : 'name_asc';
    const nextSearch = buildUrlSearchParams({
      query: debouncedQuery,
      states: filters.states,
      statuses: filters.statuses,
      sort: userSort && userSort !== defaultSort ? userSort : null,
      page: safePage,
    });
    const current = window.location.search;
    if (nextSearch !== current) {
      const target = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      window.history.replaceState(null, '', target);
    }
  }, [
    debouncedQuery,
    filters.states,
    filters.statuses,
    userSort,
    isQueryActive,
    safePage,
  ]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseUrlSearchState(window.location.search);
      setInputValueState(next.query);
      setFilters({ states: next.states, statuses: next.statuses });
      setUserSort(next.sort);
      setPageState(next.page);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setInputValue = useCallback((value: string) => {
    setInputValueState(value);
  }, []);

  const clearQuery = useCallback(() => {
    setInputValueState('');
    setUserSort(null);
    setPageState(1);
  }, []);

  const toggleState = useCallback((value: string) => {
    setFilters((prev) => ({
      ...prev,
      states: toggleFilterValue(prev.states, value),
    }));
    setPageState(1);
  }, []);

  const toggleStatus = useCallback((value: string) => {
    setFilters((prev) => ({
      ...prev,
      statuses: toggleFilterValue(prev.statuses, value),
    }));
    setPageState(1);
  }, []);

  const setStates = useCallback((states: string[]) => {
    const sorted = [...new Set(states)].sort((a, b) => a.localeCompare(b, 'en'));
    setFilters((prev) => ({ ...prev, states: sorted }));
    setPageState(1);
  }, []);

  const setStatuses = useCallback((statuses: string[]) => {
    const sorted = [...new Set(statuses)].sort((a, b) =>
      a.localeCompare(b, 'en'),
    );
    setFilters((prev) => ({ ...prev, statuses: sorted }));
    setPageState(1);
  }, []);

  const clearStates = useCallback(() => {
    setFilters((prev) => ({ ...prev, states: [] }));
    setPageState(1);
  }, []);

  const clearStatuses = useCallback(() => {
    setFilters((prev) => ({ ...prev, statuses: [] }));
    setPageState(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ states: [], statuses: [] });
    setPageState(1);
  }, []);

  const clearAll = useCallback(() => {
    setInputValueState('');
    setFilters({ states: [], statuses: [] });
    setUserSort(null);
    setPageState(1);
  }, []);

  const setSortMode = useCallback((mode: SortMode) => {
    setUserSort(mode);
    setPageState(1);
  }, []);

  const setPage = useCallback((nextPage: number) => {
    setPageState(Math.max(1, nextPage));
  }, []);

  const applySuggestionQuery = useCallback((value: string) => {
    setInputValueState(value);
    setUserSort(null);
    setPageState(1);
  }, []);

  return {
    inputValue,
    debouncedQuery,
    isDebouncing,
    filters,
    facetedOptions,
    sortMode,
    page: safePage,
    totalPages,
    pageItems,
    filteredCount,
    unfilteredCount,
    outcome,
    hasFilters,
    isQueryActive,
    setInputValue,
    clearQuery,
    toggleState,
    toggleStatus,
    setStates,
    setStatuses,
    clearStates,
    clearStatuses,
    clearFilters,
    clearAll,
    setSortMode,
    setPage,
    applySuggestionQuery,
  };
}
