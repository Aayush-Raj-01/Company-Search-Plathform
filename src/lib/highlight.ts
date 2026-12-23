import type { HighlightRange } from '../types/company.ts';
import { expandAbbreviation } from './normalization.ts';

interface WordSpan {
  start: number;
  end: number;
  norm: string;
}

const WORD_RE = /[\p{L}\p{N}]+/gu;

function extractWordSpans(text: string): WordSpan[] {
  const spans: WordSpan[] = [];
  WORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WORD_RE.exec(text)) !== null) {
    const rawWord = match[0];
    const norm = expandAbbreviation(rawWord.normalize('NFKC').toLowerCase());
    spans.push({
      start: match.index,
      end: match.index + rawWord.length,
      norm,
    });
  }
  return spans;
}

export function mergeRanges(ranges: HighlightRange[]): HighlightRange[] {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: HighlightRange[] = [];

  for (const range of sorted) {
    if (range.end <= range.start) continue;
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }

  return merged;
}

/**
 * Highlights specific token indices (and optional prefix lengths on a token).
 */
export function getTokenHighlightRanges(
  text: string,
  matchedIndices: ReadonlyArray<{ index: number; prefixLength?: number }>,
): HighlightRange[] {
  if (!text || matchedIndices.length === 0) return [];
  const spans = extractWordSpans(text);
  const ranges: HighlightRange[] = [];

  for (const item of matchedIndices) {
    const span = spans[item.index];
    if (!span) continue;

    if (
      item.prefixLength !== undefined &&
      item.prefixLength > 0 &&
      item.prefixLength < span.end - span.start
    ) {
      ranges.push({
        start: span.start,
        end: span.start + item.prefixLength,
      });
    } else {
      ranges.push({ start: span.start, end: span.end });
    }
  }

  return mergeRanges(ranges);
}

/**
 * Highlights all word tokens in a text string (used for exact full matches).
 */
export function getFullHighlightRanges(text: string): HighlightRange[] {
  if (!text.trim()) return [];
  const spans = extractWordSpans(text);
  if (spans.length === 0) return [];
  const first = spans[0];
  const last = spans[spans.length - 1];
  if (!first || !last) return [];
  return [{ start: first.start, end: last.end }];
}

/**
 * Highlights a normalized prefix match against the original text, handling
 * punctuation and pvt/ltd expansions cleanly.
 */
export function getPrefixHighlightRanges(
  text: string,
  queryFull: string,
): HighlightRange[] {
  if (!text || !queryFull) return [];
  const spans = extractWordSpans(text);
  const queryTokens = queryFull.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return [];

  const ranges: HighlightRange[] = [];
  for (let i = 0; i < queryTokens.length; i += 1) {
    const qt = queryTokens[i];
    const span = spans[i];
    if (!qt || !span) break;

    if (span.norm === qt) {
      ranges.push({ start: span.start, end: span.end });
    } else if (i === queryTokens.length - 1 && span.norm.startsWith(qt)) {
      const rawLength = span.end - span.start;
      const highlightLen =
        qt.length <= rawLength ? qt.length : rawLength;
      ranges.push({ start: span.start, end: span.start + highlightLen });
    } else {
      break;
    }
  }

  if (ranges.length === 0) return [];
  const first = ranges[0];
  const last = ranges[ranges.length - 1];
  if (!first || !last) return [];
  return [{ start: first.start, end: last.end }];
}

/**
 * Highlights a normalized alphanumeric substring inside a company number
 * (ignoring spaces/hyphens in the display string if present).
 */
export function getNumberHighlightRanges(
  rawNumber: string,
  queryNumberNorm: string,
): HighlightRange[] {
  if (!rawNumber || !queryNumberNorm) return [];

  let normChars = '';
  const mapToOriginal: number[] = [];

  for (let i = 0; i < rawNumber.length; i += 1) {
    const ch = rawNumber[i];
    if (!ch) continue;
    const norm = ch.normalize('NFKC').toUpperCase();
    if (/^[A-Z0-9]$/.test(norm)) {
      normChars += norm;
      mapToOriginal.push(i);
    }
  }

  const idx = normChars.indexOf(queryNumberNorm);
  if (idx === -1) return [];

  const start = mapToOriginal[idx];
  const endCharIdx = mapToOriginal[idx + queryNumberNorm.length - 1];
  if (start === undefined || endCharIdx === undefined) return [];

  return [{ start, end: endCharIdx + 1 }];
}
