export const CSV_COLUMN_MAP = {
  company_number: 'companyNumber',
  name: 'name',
  old_name: 'oldName',
  state: 'state',
  incorporated: 'incorporated',
  status: 'status',
  paid_up_capital_inr: 'paidUpCapitalInr',
} as const;

export const EXPECTED_CSV_HEADERS = Object.keys(CSV_COLUMN_MAP) as ReadonlyArray<
  keyof typeof CSV_COLUMN_MAP
>;

export interface RawCsvRow {
  company_number?: string;
  name?: string;
  old_name?: string;
  state?: string;
  incorporated?: string;
  status?: string;
  paid_up_capital_inr?: string;
}

export interface CompanyRecord {
  id: string;
  rowNumber: number;
  companyNumber: string;
  name: string;
  oldName: string;
  state: string;
  incorporated: string;
  status: string;
  paidUpCapitalInr: number | null;
  rawPaidUpCapitalInr: string;
  hasMissingFields: boolean;
}

export interface UnusableRow {
  rowNumber: number;
  reason: string;
  rawPreview: string;
}

export interface CsvParseResult {
  records: CompanyRecord[];
  unusableRows: UnusableRow[];
  emptyRowsSkipped: number;
  totalDataRows: number;
  headerMismatch: string[];
}

export interface NormalizedText {
  raw: string;
  full: string;
  core: string;
  compact: string;
  coreCompact: string;
  tokens: string[];
  coreTokens: string[];
  number: string;
}

export interface IndexedCompany {
  record: CompanyRecord;
  nameNorm: NormalizedText;
  oldNameNorm: NormalizedText;
  numberNorm: string;
}

export type MatchTier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type MatchedField = 'number' | 'name' | 'oldName';

export interface HighlightRange {
  start: number;
  end: number;
}

export interface SearchMatch {
  company: CompanyRecord;
  tier: MatchTier;
  label: string;
  matchedField: MatchedField;
  qualityScore: number;
  editTotal: number;
  isFuzzy: boolean;
  nameHighlights: HighlightRange[];
  oldNameHighlights: HighlightRange[];
  numberHighlights: HighlightRange[];
}

export interface WeakCandidate {
  company: CompanyRecord;
  reason: string;
  matchedField: MatchedField;
  nameHighlights: HighlightRange[];
  oldNameHighlights: HighlightRange[];
  numberHighlights: HighlightRange[];
}

export type SearchOutcomeKind =
  | 'all'
  | 'matches'
  | 'too_long'
  | 'empty_after_normalization'
  | 'suffix_only'
  | 'common_only'
  | 'no_match';

export interface SearchOutcome {
  kind: SearchOutcomeKind;
  query: string;
  normalizedQuery: string;
  matches: SearchMatch[];
  didYouMeanNumbers: WeakCandidate[];
  weakCandidates: WeakCandidate[];
  maxQueryLength: number;
}

export interface FilterState {
  states: string[];
  statuses: string[];
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

export interface FilterOptions {
  states: FilterOption[];
  statuses: FilterOption[];
}

export type SortMode =
  | 'relevance'
  | 'name_asc'
  | 'name_desc'
  | 'incorporated_desc'
  | 'incorporated_asc'
  | 'capital_desc'
  | 'capital_asc'
  | 'state_asc'
  | 'state_desc'
  | 'cin_asc'
  | 'cin_desc';

export type ViewMode = 'line' | 'card';

export type ThemePreference = 'light' | 'dark' | 'system';

export type ResolvedTheme = 'light' | 'dark';

export interface UrlSearchState {
  query: string;
  states: string[];
  statuses: string[];
  sort: SortMode | null;
  page: number;
}
