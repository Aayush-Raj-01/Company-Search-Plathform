import type {
  CompanyRecord,
  FilterOption,
  FilterOptions,
  FilterState,
} from '../types/company.ts';

function buildSortedOptions(counts: Map<string, number>): FilterOption[] {
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([value, count]) => ({
      value,
      label: value,
      count,
    }));
}

/**
 * Derives deduplicated, alphabetically sorted State and Status options
 * directly from the loaded dataset (never hardcoded).
 */
export function deriveFilterOptions(records: CompanyRecord[]): FilterOptions {
  const stateCounts = new Map<string, number>();
  const statusCounts = new Map<string, number>();

  for (const record of records) {
    const state = record.state.trim();
    if (state) {
      stateCounts.set(state, (stateCounts.get(state) ?? 0) + 1);
    }

    const status = record.status.trim();
    if (status) {
      statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
    }
  }

  return {
    states: buildSortedOptions(stateCounts),
    statuses: buildSortedOptions(statusCounts),
  };
}

/**
 * Computes faceted option counts against the current base candidate set
 * (already narrowed by the search query):
 * - State counts apply the selected Status filters (OR within status)
 * - Status counts apply the selected State filters (OR within state)
 * All known dataset values remain present with count 0 if excluded.
 */
export function deriveFacetedFilterOptions<T>(
  baseOptions: FilterOptions,
  items: T[],
  getCompany: (item: T) => CompanyRecord,
  filters: FilterState,
): FilterOptions {
  const stateCounts = new Map<string, number>();
  for (const opt of baseOptions.states) stateCounts.set(opt.value, 0);

  const statusCounts = new Map<string, number>();
  for (const opt of baseOptions.statuses) statusCounts.set(opt.value, 0);

  const selectedStates =
    filters.states.length > 0 ? new Set(filters.states) : null;
  const selectedStatuses =
    filters.statuses.length > 0 ? new Set(filters.statuses) : null;

  for (const item of items) {
    const company = getCompany(item);
    const st = company.state.trim();
    const stat = company.status.trim();

    const matchesState = !selectedStates || selectedStates.has(st);
    const matchesStatus = !selectedStatuses || selectedStatuses.has(stat);

    if (st && matchesStatus) {
      stateCounts.set(st, (stateCounts.get(st) ?? 0) + 1);
    }
    if (stat && matchesState) {
      statusCounts.set(stat, (statusCounts.get(stat) ?? 0) + 1);
    }
  }

  return {
    states: baseOptions.states.map((opt) => ({
      ...opt,
      count: stateCounts.get(opt.value) ?? 0,
    })),
    statuses: baseOptions.statuses.map((opt) => ({
      ...opt,
      count: statusCounts.get(opt.value) ?? 0,
    })),
  };
}

/**
 * OR within each filter group, AND across State and Status.
 * Empty selection in a group means all values match.
 */
export function matchesFilters(
  record: CompanyRecord,
  filters: FilterState,
): boolean {
  if (
    filters.states.length > 0 &&
    !filters.states.includes(record.state.trim())
  ) {
    return false;
  }
  if (
    filters.statuses.length > 0 &&
    !filters.statuses.includes(record.status.trim())
  ) {
    return false;
  }
  return true;
}

export function applyFilters<T>(
  items: T[],
  getCompany: (item: T) => CompanyRecord,
  filters: FilterState,
): T[] {
  if (filters.states.length === 0 && filters.statuses.length === 0) {
    return items;
  }
  return items.filter((item) => matchesFilters(getCompany(item), filters));
}

export function hasActiveFilters(filters: FilterState): boolean {
  return filters.states.length > 0 || filters.statuses.length > 0;
}

export function toggleFilterValue(list: string[], value: string): string[] {
  if (list.includes(value)) {
    return list.filter((item) => item !== value);
  }
  return [...list, value].sort((a, b) => a.localeCompare(b, 'en'));
}

export function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
