import Fuse from 'fuse.js';
import type {
  CompanyRecord,
  IndexedCompany,
  MatchedField,
  MatchTier,
  NormalizedText,
  SearchMatch,
  SearchOutcome,
  WeakCandidate,
} from '../types/company.ts';
import {
  getFullHighlightRanges,
  getNumberHighlightRanges,
  getPrefixHighlightRanges,
  getTokenHighlightRanges,
} from './highlight.ts';
import {
  damerauLevenshtein,
  isCommonWordOnly,
  isDistinctiveWord,
  isLegalSuffixOnly,
  isPartialNumberQuery,
  MAX_QUERY_LENGTH,
  maxEditsForToken,
  normalizeNumber,
  normalizeText,
} from './normalization.ts';
import {
  compareCompaniesAlphabetically,
  compareSearchMatches,
  getMatchLabel,
} from './ranking.ts';

export interface SearchIndex {
  entries: IndexedCompany[];
  byNumber: Map<string, IndexedCompany[]>;
  fuse: Fuse<IndexedCompany>;
  alphabetical: CompanyRecord[];
}

interface FieldMatchCandidate {
  tier: MatchTier;
  qualityScore: number;
  editTotal: number;
  isFuzzy: boolean;
  matchedField: MatchedField;
  matchedIndices: Array<{ index: number; prefixLength?: number }>;
  highlightMode: 'full' | 'prefix' | 'tokens' | 'number';
}

interface TokenAssignment {
  index: number;
  cost: number;
  edits: number;
  prefixLength?: number;
  kind: 'exact' | 'prefix' | 'fuzzy';
}

/**
 * Builds the search index once after CSV load. Precomputes normalized forms
 * for every record and initializes a tuned Fuse.js instance used strictly for
 * weak "possible match" suggestions when no tiered match exists.
 */
export function buildSearchIndex(records: CompanyRecord[]): SearchIndex {
  const entries: IndexedCompany[] = records.map((record) => {
    const nameNorm = normalizeText(record.name);
    const oldNameNorm = normalizeText(record.oldName);
    const numberNorm = normalizeNumber(record.companyNumber);

    return {
      record,
      nameNorm,
      oldNameNorm,
      numberNorm,
    };
  });

  const byNumber = new Map<string, IndexedCompany[]>();
  for (const entry of entries) {
    if (!entry.numberNorm) continue;
    const list = byNumber.get(entry.numberNorm) ?? [];
    list.push(entry);
    byNumber.set(entry.numberNorm, list);
  }

  const fuse = new Fuse(entries, {
    keys: [
      { name: 'nameNorm.core', weight: 0.7 },
      { name: 'oldNameNorm.core', weight: 0.3 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
    includeScore: true,
    minMatchCharLength: 3,
    distance: 40,
  });

  const alphabetical = [...records].sort(compareCompaniesAlphabetically);

  return { entries, byNumber, fuse, alphabetical };
}

function matchTokensWordByWord(
  queryTokens: string[],
  targetTokens: string[],
  allowFuzzy: boolean,
): {
  assignments: TokenAssignment[];
  editTotal: number;
  hasFuzzy: boolean;
  hasPrefix: boolean;
  qualityScore: number;
} | null {
  if (queryTokens.length === 0 || targetTokens.length === 0) return null;

  const usedIndices = new Set<number>();
  const assignments: TokenAssignment[] = [];
  let editTotal = 0;
  let hasFuzzy = false;
  let hasPrefix = false;
  let totalCost = 0;

  // Match distinctive tokens before common tokens so e.g. "india" doesn't steal a slot
  const orderedQuery = queryTokens
    .map((token, origPos) => ({ token, origPos }))
    .sort((a, b) => {
      const da = isDistinctiveWord(a.token) ? 0 : 1;
      const db = isDistinctiveWord(b.token) ? 0 : 1;
      if (da !== db) return da - db;
      return b.token.length - a.token.length || a.origPos - b.origPos;
    });

  for (const { token: qt } of orderedQuery) {
    let best: TokenAssignment | null = null;
    const distinctive = isDistinctiveWord(qt);
    const maxAllowed = allowFuzzy && distinctive ? maxEditsForToken(qt) : 0;

    for (let ti = 0; ti < targetTokens.length; ti += 1) {
      if (usedIndices.has(ti)) continue;
      const tt = targetTokens[ti];
      if (!tt) continue;

      if (qt === tt) {
        best = { index: ti, cost: 0, edits: 0, kind: 'exact' };
        break;
      }

      if (qt.length >= 2 && distinctive && tt.startsWith(qt)) {
        const candidate: TokenAssignment = {
          index: ti,
          cost: 0.4 + (tt.length - qt.length) * 0.01,
          edits: 0,
          prefixLength: qt.length,
          kind: 'prefix',
        };
        if (!best || candidate.cost < best.cost) {
          best = candidate;
        }
        continue;
      }

      if (maxAllowed > 0 && isDistinctiveWord(tt)) {
        const dist = damerauLevenshtein(qt, tt, maxAllowed);
        if (dist <= maxAllowed) {
          const candidate: TokenAssignment = {
            index: ti,
            cost: dist * 2 + Math.abs(tt.length - qt.length) * 0.05,
            edits: dist,
            kind: 'fuzzy',
          };
          if (!best || candidate.cost < best.cost) {
            best = candidate;
          }
        }
      }
    }

    if (!best) return null;

    usedIndices.add(best.index);
    assignments.push(best);
    totalCost += best.cost;
    editTotal += best.edits;
    if (best.kind === 'fuzzy') hasFuzzy = true;
    if (best.kind === 'prefix') hasPrefix = true;
  }

  // Reward closer length match (fewer unmatched extra words) and matching order
  const extraWordPenalty = Math.max(0, targetTokens.length - queryTokens.length) * 0.15;

  return {
    assignments,
    editTotal,
    hasFuzzy,
    hasPrefix,
    qualityScore: totalCost + extraWordPenalty,
  };
}

function evaluateNameField(
  query: NormalizedText,
  target: NormalizedText,
  field: 'name' | 'oldName',
): FieldMatchCandidate | null {
  if (!target.full) return null;
  const isCurrent = field === 'name';

  // Single-character query: prefix matching only, no fuzzy matching.
  if (query.full.length === 1) {
    if (target.full.startsWith(query.full)) {
      return {
        tier: 6,
        qualityScore: isCurrent ? 0 : 1,
        editTotal: 0,
        isFuzzy: false,
        matchedField: field,
        matchedIndices: [],
        highlightMode: 'prefix',
      };
    }
    return null;
  }

  // Tier 2 / Tier 3: Exact full name / exact full former name.
  if (target.full === query.full) {
    return {
      tier: isCurrent ? 2 : 3,
      qualityScore: 0,
      editTotal: 0,
      isFuzzy: false,
      matchedField: field,
      matchedIndices: [],
      highlightMode: 'full',
    };
  }

  // Tier 4 / Tier 5: Exact core or compact match.
  // Keep "india" in core, so "Girnar Infra (India)" never matches "Girnar Infra".
  const coreMatches =
    query.core.length > 0 && target.core.length > 0 && target.core === query.core;
  const compactMatches =
    target.compact === query.compact ||
    (query.coreCompact.length > 0 && target.coreCompact === query.coreCompact);

  if (coreMatches || compactMatches) {
    const exactCompactFull = target.compact === query.compact;
    const matchedIndices = target.coreTokens.map((_, index) => ({ index }));
    const highlightIndices = exactCompactFull
      ? target.tokens.map((_, index) => ({ index }))
      : matchedIndices;
    const qualityScore = exactCompactFull
      ? 0
      : coreMatches
        ? 0.2
        : 0.4;

    return {
      tier: isCurrent ? 4 : 5,
      qualityScore,
      editTotal: 0,
      isFuzzy: false,
      matchedField: field,
      matchedIndices: highlightIndices,
      highlightMode: 'tokens',
    };
  }

  // Tier 6: Target starts with query (current before former).
  if (target.full.startsWith(query.full)) {
    const extraLengthPenalty = (target.full.length - query.full.length) * 0.005;
    return {
      tier: 6,
      qualityScore: (isCurrent ? 0 : 0.5) + extraLengthPenalty,
      editTotal: 0,
      isFuzzy: false,
      matchedField: field,
      matchedIndices: [],
      highlightMode: 'prefix',
    };
  }

  // Tier 7: All query words present in any order (exact or word-prefix).
  const hasDistinctiveQueryWord = query.tokens.some(isDistinctiveWord);
  if (!hasDistinctiveQueryWord) return null;

  const exactWordMatch = matchTokensWordByWord(
    query.tokens,
    target.tokens,
    false,
  );
  if (exactWordMatch) {
    const coreBonus =
      query.coreTokens.length > 0 &&
      target.coreTokens.length === query.coreTokens.length
        ? -0.2
        : 0;
    return {
      tier: 7,
      qualityScore: 1 + exactWordMatch.qualityScore + coreBonus,
      editTotal: 0,
      isFuzzy: false,
      matchedField: field,
      matchedIndices: exactWordMatch.assignments.map((a) => ({
        index: a.index,
        prefixLength: a.prefixLength,
      })),
      highlightMode: 'tokens',
    };
  }

  // Tier 8: All query words matched allowing word-by-word typos.
  const fuzzyWordMatch = matchTokensWordByWord(
    query.tokens,
    target.tokens,
    true,
  );
  if (fuzzyWordMatch && fuzzyWordMatch.hasFuzzy) {
    // Require at least one distinctive word to match meaningfully (already ensured)
    return {
      tier: 8,
      qualityScore: fuzzyWordMatch.qualityScore,
      editTotal: fuzzyWordMatch.editTotal,
      isFuzzy: true,
      matchedField: field,
      matchedIndices: fuzzyWordMatch.assignments.map((a) => ({
        index: a.index,
        prefixLength: a.prefixLength,
      })),
      highlightMode: 'tokens',
    };
  }

  return null;
}

function toSearchMatch(
  entry: IndexedCompany,
  candidate: FieldMatchCandidate,
  query: NormalizedText,
): SearchMatch {
  const { record } = entry;
  let nameHighlights: SearchMatch['nameHighlights'] = [];
  let oldNameHighlights: SearchMatch['oldNameHighlights'] = [];
  let numberHighlights: SearchMatch['numberHighlights'] = [];

  if (candidate.matchedField === 'number') {
    numberHighlights = getNumberHighlightRanges(
      record.companyNumber,
      query.number,
    );
  } else if (candidate.matchedField === 'name') {
    if (candidate.highlightMode === 'full') {
      nameHighlights = getFullHighlightRanges(record.name);
    } else if (candidate.highlightMode === 'prefix') {
      nameHighlights = getPrefixHighlightRanges(record.name, query.full);
    } else {
      nameHighlights = getTokenHighlightRanges(
        record.name,
        candidate.matchedIndices,
      );
    }
  } else {
    if (candidate.highlightMode === 'full') {
      oldNameHighlights = getFullHighlightRanges(record.oldName);
    } else if (candidate.highlightMode === 'prefix') {
      oldNameHighlights = getPrefixHighlightRanges(record.oldName, query.full);
    } else {
      oldNameHighlights = getTokenHighlightRanges(
        record.oldName,
        candidate.matchedIndices,
      );
    }
  }

  return {
    company: record,
    tier: candidate.tier,
    label: getMatchLabel(candidate.tier, candidate.matchedField),
    matchedField: candidate.matchedField,
    qualityScore: candidate.qualityScore,
    editTotal: candidate.editTotal,
    isFuzzy: candidate.isFuzzy,
    nameHighlights,
    oldNameHighlights,
    numberHighlights,
  };
}

function pickBestCandidate(
  a: FieldMatchCandidate | null,
  b: FieldMatchCandidate | null,
): FieldMatchCandidate | null {
  if (!a) return b;
  if (!b) return a;
  if (a.tier !== b.tier) return a.tier < b.tier ? a : b;
  if (a.qualityScore !== b.qualityScore) {
    return a.qualityScore < b.qualityScore ? a : b;
  }
  const orderA = a.matchedField === 'oldName' ? 1 : 0;
  const orderB = b.matchedField === 'oldName' ? 1 : 0;
  return orderA <= orderB ? a : b;
}

function findDidYouMeanNumbers(
  index: SearchIndex,
  queryNumber: string,
): WeakCandidate[] {
  if (queryNumber.length < 18) return [];
  if (index.byNumber.has(queryNumber)) return [];

  const suggestions: WeakCandidate[] = [];
  for (const entry of index.entries) {
    if (!entry.numberNorm) continue;
    const dist = damerauLevenshtein(queryNumber, entry.numberNorm, 1);
    if (dist === 1) {
      suggestions.push({
        company: entry.record,
        reason: '1 character away from this company number',
        matchedField: 'number',
        nameHighlights: [],
        oldNameHighlights: [],
        numberHighlights: [],
      });
    }
  }

  return suggestions.sort((a, b) =>
    a.company.companyNumber.localeCompare(b.company.companyNumber, 'en'),
  );
}

function findWeakFuseCandidates(
  index: SearchIndex,
  query: NormalizedText,
): WeakCandidate[] {
  // Only suggest weak matches when the query has meaningful distinctive text
  const distinctiveTokens = query.coreTokens.filter(
    (t) => t.length >= 4 && isDistinctiveWord(t),
  );
  if (distinctiveTokens.length === 0) return [];

  const searchPhrase = query.core || query.full;
  const hits = index.fuse.search(searchPhrase, { limit: 4 });

  const candidates: WeakCandidate[] = [];
  for (const hit of hits) {
    if (hit.score === undefined || hit.score > 0.34) continue;
    const { record, nameNorm, oldNameNorm } = hit.item;
    const matchesOld =
      Boolean(oldNameNorm.core) &&
      !nameNorm.core.includes(distinctiveTokens[0] ?? '') &&
      hit.item.oldNameNorm.core.length > 0;

    // Require at least one token to be within a loose sanity distance (<= 3)
    const targetTokens = [
      ...nameNorm.coreTokens,
      ...oldNameNorm.coreTokens,
    ].filter(isDistinctiveWord);

    const hasPlausibleToken = distinctiveTokens.some((qt) =>
      targetTokens.some(
        (tt) => damerauLevenshtein(qt, tt, 3) <= Math.min(3, Math.floor(Math.max(qt.length, tt.length) * 0.45)),
      ),
    );
    if (!hasPlausibleToken) continue;

    candidates.push({
      company: record,
      reason: 'Possible match based on spelling similarity',
      matchedField: matchesOld ? 'oldName' : 'name',
      nameHighlights: [],
      oldNameHighlights: [],
      numberHighlights: [],
    });
  }

  return candidates.slice(0, 3);
}

/**
 * Runs the complete search pipeline for a query string against the prebuilt index.
 * State and status are never text-matched; they are applied strictly as filters.
 */
export function evaluateSearch(
  index: SearchIndex,
  rawQuery: string,
): SearchOutcome {
  if (rawQuery.length === 0 || rawQuery.trim().length === 0) {
    return {
      kind: 'all',
      query: rawQuery,
      normalizedQuery: '',
      matches: [],
      didYouMeanNumbers: [],
      weakCandidates: [],
      maxQueryLength: MAX_QUERY_LENGTH,
    };
  }

  if (rawQuery.length > MAX_QUERY_LENGTH) {
    return {
      kind: 'too_long',
      query: rawQuery,
      normalizedQuery: '',
      matches: [],
      didYouMeanNumbers: [],
      weakCandidates: [],
      maxQueryLength: MAX_QUERY_LENGTH,
    };
  }

  const query = normalizeText(rawQuery);
  if (!query.full && !query.number) {
    return {
      kind: 'empty_after_normalization',
      query: rawQuery,
      normalizedQuery: '',
      matches: [],
      didYouMeanNumbers: [],
      weakCandidates: [],
      maxQueryLength: MAX_QUERY_LENGTH,
    };
  }

  if (isLegalSuffixOnly(query)) {
    return {
      kind: 'suffix_only',
      query: rawQuery,
      normalizedQuery: query.full,
      matches: [],
      didYouMeanNumbers: [],
      weakCandidates: [],
      maxQueryLength: MAX_QUERY_LENGTH,
    };
  }

  if (isCommonWordOnly(query)) {
    return {
      kind: 'common_only',
      query: rawQuery,
      normalizedQuery: query.full,
      matches: [],
      didYouMeanNumbers: [],
      weakCandidates: [],
      maxQueryLength: MAX_QUERY_LENGTH,
    };
  }

  const allowPartialNumber = isPartialNumberQuery(rawQuery, query.number);
  const matches: SearchMatch[] = [];

  for (const entry of index.entries) {
    let best: FieldMatchCandidate | null = null;

    // Tier 1: Exact company number match
    if (query.number && entry.numberNorm && entry.numberNorm === query.number) {
      best = {
        tier: 1,
        qualityScore: 0,
        editTotal: 0,
        isFuzzy: false,
        matchedField: 'number',
        matchedIndices: [],
        highlightMode: 'number',
      };
    }

    // Current and former name evaluations
    if (!best) {
      const nameCandidate = evaluateNameField(query, entry.nameNorm, 'name');
      const oldNameCandidate = entry.oldNameNorm.full
        ? evaluateNameField(query, entry.oldNameNorm, 'oldName')
        : null;
      best = pickBestCandidate(nameCandidate, oldNameCandidate);
    }

    // Partial company number (from 2 characters) at Tier 7
    if (allowPartialNumber && entry.numberNorm) {
      const matchIdx = entry.numberNorm.indexOf(query.number);
      if (matchIdx !== -1) {
        const isPrefix = matchIdx === 0;
        const isSuffix =
          matchIdx + query.number.length === entry.numberNorm.length;
        const positionPenalty = isPrefix
          ? 0
          : isSuffix
            ? 0.1
            : 0.2 + matchIdx * 0.005;
        const partialNumberCandidate: FieldMatchCandidate = {
          tier: 7,
          qualityScore:
            0.5 +
            positionPenalty +
            (entry.numberNorm.length - query.number.length) * 0.001,
          editTotal: 0,
          isFuzzy: false,
          matchedField: 'number',
          matchedIndices: [],
          highlightMode: 'number',
        };
        best = pickBestCandidate(best, partialNumberCandidate);
      }
    }

    if (best) {
      matches.push(toSearchMatch(entry, best, query));
    }
  }

  matches.sort(compareSearchMatches);

  if (matches.length > 0) {
    return {
      kind: 'matches',
      query: rawQuery,
      normalizedQuery: query.full || query.number,
      matches,
      didYouMeanNumbers: [],
      weakCandidates: [],
      maxQueryLength: MAX_QUERY_LENGTH,
    };
  }

  // Zero tiered matches: check 1-edit CIN suggestions (18+ chars only) separately.
  const didYouMeanNumbers = findDidYouMeanNumbers(index, query.number);
  const weakCandidates =
    didYouMeanNumbers.length === 0 && !allowPartialNumber
      ? findWeakFuseCandidates(index, query)
      : [];

  return {
    kind: 'no_match',
    query: rawQuery,
    normalizedQuery: query.full || query.number,
    matches: [],
    didYouMeanNumbers,
    weakCandidates,
    maxQueryLength: MAX_QUERY_LENGTH,
  };
}
