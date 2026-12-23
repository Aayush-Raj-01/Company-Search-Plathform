import type {
  CompanyRecord,
  MatchTier,
  SearchMatch,
  SortMode,
} from '../types/company.ts';

export const TIER_LABELS: Record<MatchTier, string> = {
  1: 'Company number match',
  2: 'Exact name match',
  3: 'Matched previous name',
  4: 'Name match',
  5: 'Matched previous name',
  6: 'Name match',
  7: 'Partial match',
  8: 'Close match, check spelling',
};

export interface SortOption {
  value: SortMode;
  label: string;
  requiresQuery?: boolean;
}

export const SORT_OPTIONS: ReadonlyArray<SortOption> = [
  { value: 'relevance', label: 'Relevance', requiresQuery: true },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
  { value: 'incorporated_desc', label: 'Newest incorporated' },
  { value: 'incorporated_asc', label: 'Oldest incorporated' },
  { value: 'capital_desc', label: 'Capital: High to Low' },
  { value: 'capital_asc', label: 'Capital: Low to High' },
  { value: 'state_asc', label: 'State: A to Z' },
  { value: 'state_desc', label: 'State: Z to A' },
  { value: 'cin_asc', label: 'CIN: A to Z' },
  { value: 'cin_desc', label: 'CIN: Z to A' },
];

const VALID_SORT_MODES = new Set<string>(SORT_OPTIONS.map((o) => o.value));

export function isSortMode(value: string | null): value is SortMode {
  return value !== null && VALID_SORT_MODES.has(value);
}

export function getMatchLabel(
  tier: MatchTier,
  matchedField: SearchMatch['matchedField'],
): string {
  if (tier === 6 && matchedField === 'oldName') {
    return 'Previous name';
  }
  return TIER_LABELS[tier];
}

function compareStrings(a: string, b: string): number {
  const lowerCmp = a.toLowerCase().localeCompare(b.toLowerCase(), 'en');
  if (lowerCmp !== 0) return lowerCmp;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Deterministic comparator for ranked search results:
 * 1. Tier (lower is better)
 * 2. Quality score within tier (lower is better)
 * 3. Current name / number before former name
 * 4. Company name A–Z
 * 5. Company number A–Z
 * 6. Stable record ID
 */
export function compareSearchMatches(a: SearchMatch, b: SearchMatch): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.qualityScore !== b.qualityScore) return a.qualityScore - b.qualityScore;

  const fieldOrderA = a.matchedField === 'oldName' ? 1 : 0;
  const fieldOrderB = b.matchedField === 'oldName' ? 1 : 0;
  if (fieldOrderA !== fieldOrderB) return fieldOrderA - fieldOrderB;

  const nameCmp = compareStrings(a.company.name, b.company.name);
  if (nameCmp !== 0) return nameCmp;

  const cinCmp = compareStrings(
    a.company.companyNumber,
    b.company.companyNumber,
  );
  if (cinCmp !== 0) return cinCmp;

  return compareStrings(a.company.id, b.company.id);
}

export function compareCompaniesAlphabetically(
  a: CompanyRecord,
  b: CompanyRecord,
): number {
  const nameCmp = compareStrings(a.name, b.name);
  if (nameCmp !== 0) return nameCmp;

  const cinCmp = compareStrings(a.companyNumber, b.companyNumber);
  if (cinCmp !== 0) return cinCmp;

  return compareStrings(a.id, b.id);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Deterministic company comparator for all non-relevance sort modes.
 * Missing/invalid values always sort to the bottom regardless of direction.
 */
export function compareCompaniesBySort(
  a: CompanyRecord,
  b: CompanyRecord,
  mode: SortMode,
): number {
  switch (mode) {
    case 'name_desc': {
      const aEmpty = !a.name.trim();
      const bEmpty = !b.name.trim();
      if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
      const cmp = compareStrings(b.name, a.name);
      if (cmp !== 0) return cmp;
      break;
    }
    case 'incorporated_desc':
    case 'incorporated_asc': {
      const aDate = ISO_DATE_RE.test(a.incorporated.trim())
        ? a.incorporated.trim()
        : '';
      const bDate = ISO_DATE_RE.test(b.incorporated.trim())
        ? b.incorporated.trim()
        : '';
      if (!aDate && !bDate) break;
      if (!aDate) return 1;
      if (!bDate) return -1;
      const cmp =
        mode === 'incorporated_desc'
          ? bDate.localeCompare(aDate)
          : aDate.localeCompare(bDate);
      if (cmp !== 0) return cmp;
      break;
    }
    case 'capital_desc':
    case 'capital_asc': {
      const aCap = a.paidUpCapitalInr;
      const bCap = b.paidUpCapitalInr;
      if (aCap === null && bCap === null) break;
      if (aCap === null) return 1;
      if (bCap === null) return -1;
      const cmp = mode === 'capital_desc' ? bCap - aCap : aCap - bCap;
      if (cmp !== 0) return cmp;
      break;
    }
    case 'state_asc':
    case 'state_desc': {
      const aState = a.state.trim();
      const bState = b.state.trim();
      if (!aState && !bState) break;
      if (!aState) return 1;
      if (!bState) return -1;
      const cmp =
        mode === 'state_asc'
          ? compareStrings(aState, bState)
          : compareStrings(bState, aState);
      if (cmp !== 0) return cmp;
      break;
    }
    case 'cin_asc':
    case 'cin_desc': {
      const aCin = a.companyNumber.trim();
      const bCin = b.companyNumber.trim();
      if (!aCin && !bCin) break;
      if (!aCin) return 1;
      if (!bCin) return -1;
      const cmp =
        mode === 'cin_asc'
          ? compareStrings(aCin, bCin)
          : compareStrings(bCin, aCin);
      if (cmp !== 0) return cmp;
      break;
    }
    case 'name_asc':
    case 'relevance':
      break;
  }

  return compareCompaniesAlphabetically(a, b);
}
