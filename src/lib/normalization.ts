import type { NormalizedText } from '../types/company.ts';

export const MAX_QUERY_LENGTH = 256;

export const LEGAL_SUFFIX_WORDS = new Set(['private', 'limited', 'llp']);

export const NON_DISTINCTIVE_WORDS = new Set([
  'private',
  'limited',
  'llp',
  'india',
]);

const ABBREVIATION_MAP = new Map<string, string>([
  ['pvt', 'private'],
  ['ltd', 'limited'],
]);

const NON_WORD_RE = /[^\p{L}\p{N}]+/gu;
const TRAILING_SUFFIX_RE = /\s+(?:private\s+limited|limited|llp)$/;
const SOLE_SUFFIX_RE = /^(?:private\s+limited|limited|llp)$/;

export function expandAbbreviation(token: string): string {
  return ABBREVIATION_MAP.get(token) ?? token;
}

export function normalizeFull(raw: string): string {
  const cleaned = raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(NON_WORD_RE, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .filter(Boolean)
    .map(expandAbbreviation)
    .join(' ');
}

/**
 * Removes trailing legal suffixes (private limited, limited, llp) while
 * keeping "india", because "X India" and "X" are distinct registered companies.
 */
export function normalizeCore(full: string): string {
  if (!full) return '';
  if (SOLE_SUFFIX_RE.test(full)) return '';
  return full.replace(TRAILING_SUFFIX_RE, '').trim();
}

export function normalizeCompact(full: string): string {
  return full.replace(/\s+/g, '');
}

export function normalizeNumber(raw: string): string {
  return raw
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function normalizeText(raw: string): NormalizedText {
  const full = normalizeFull(raw);
  const core = normalizeCore(full);
  const tokens = full ? full.split(' ') : [];
  const coreTokens = core ? core.split(' ') : [];

  return {
    raw,
    full,
    core,
    compact: normalizeCompact(full),
    coreCompact: normalizeCompact(core),
    tokens,
    coreTokens,
    number: normalizeNumber(raw),
  };
}

export function isLegalSuffixOnly(norm: NormalizedText): boolean {
  return (
    norm.tokens.length > 0 &&
    norm.tokens.every((token) => LEGAL_SUFFIX_WORDS.has(token))
  );
}

export function isCommonWordOnly(norm: NormalizedText): boolean {
  return (
    norm.tokens.length > 0 &&
    !isLegalSuffixOnly(norm) &&
    norm.tokens.every((token) => NON_DISTINCTIVE_WORDS.has(token))
  );
}

export function isDistinctiveWord(token: string): boolean {
  return !NON_DISTINCTIVE_WORDS.has(token);
}

/**
 * Per-word edit tolerance:
 * - 1 to 3 chars: 0 edits
 * - 4 to 7 chars: 1 edit
 * - 8+ chars: 2 edits
 */
export function maxEditsForToken(token: string): number {
  const len = token.length;
  if (len <= 3) return 0;
  if (len <= 7) return 1;
  return 2;
}

/**
 * Optimal string alignment (restricted Damerau-Levenshtein) distance where
 * an adjacent transposition counts as 1 edit.
 */
export function damerauLevenshtein(
  a: string,
  b: string,
  maxDistance?: number,
): number {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;

  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  if (maxDistance !== undefined && Math.abs(lenA - lenB) > maxDistance) {
    return maxDistance + 1;
  }

  let prevPrev: number[] = [];
  let prev: number[] = Array.from({ length: lenB + 1 }, (_, j) => j);

  for (let i = 1; i <= lenA; i += 1) {
    const curr: number[] = new Array<number>(lenB + 1);
    curr[0] = i;
    let rowMin = i;

    for (let j = 1; j <= lenB; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        (prev[j] ?? Infinity) + 1,
        (curr[j - 1] ?? Infinity) + 1,
        (prev[j - 1] ?? Infinity) + cost,
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, (prevPrev[j - 2] ?? Infinity) + 1);
      }

      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (maxDistance !== undefined && rowMin > maxDistance) {
      return maxDistance + 1;
    }

    prevPrev = prev;
    prev = curr;
  }

  return prev[lenB] ?? Math.max(lenA, lenB);
}

export const MIN_PARTIAL_NUMBER_LENGTH = 2;

/**
 * Checks whether a query looks like a CIN / company number fragment
 * (at least 2 alphanumeric chars and contains at least one digit).
 */
export function isPartialNumberQuery(
  raw: string,
  numberNorm: string,
): boolean {
  if (numberNorm.length < MIN_PARTIAL_NUMBER_LENGTH) return false;
  if (!/\d/.test(numberNorm)) return false;

  const trimmed = raw.trim();
  const parts = trimmed.split(/[\s\-_./]+/).filter(Boolean);
  return parts.length > 0 && parts.every((part) => /^[a-z0-9]+$/i.test(part));
}
