import { describe, expect, it } from 'vitest';
import {
  damerauLevenshtein,
  isCommonWordOnly,
  isLegalSuffixOnly,
  isPartialNumberQuery,
  maxEditsForToken,
  normalizeCompact,
  normalizeCore,
  normalizeFull,
  normalizeNumber,
  normalizeText,
} from '../lib/normalization.ts';

describe('normalization', () => {
  it('normalizes whitespace, punctuation, NFKC Unicode, and abbreviations', () => {
    expect(normalizeFull('  ABC  Technologies  Pvt.  Ltd. ')).toBe(
      'abc technologies private limited',
    );
    expect(normalizeFull('Girnar Infra (India) Limited')).toBe(
      'girnar infra india limited',
    );
    expect(normalizeFull('Everline Foods Pvt Ltd')).toBe(
      'everline foods private limited',
    );
    expect(normalizeFull('ＡＢＣ-Infra/Exports')).toBe('abc infra exports');
  });

  it('strips trailing legal suffixes in core while preserving India', () => {
    expect(normalizeCore('quillon agro india private limited')).toBe(
      'quillon agro india',
    );
    expect(normalizeCore('girnar infra india limited')).toBe(
      'girnar infra india',
    );
    expect(normalizeCore('acme advisory llp')).toBe('acme advisory');
    expect(normalizeCore('private limited')).toBe('');
    expect(normalizeCore('limited')).toBe('');
  });

  it('builds compact and number forms cleanly', () => {
    expect(normalizeCompact('blue peak trading private limited')).toBe(
      'bluepeaktradingprivatelimited',
    );
    expect(normalizeNumber(' u91543-wb 1991 ptc 100411 ')).toBe(
      'U91543WB1991PTC100411',
    );
  });

  it('detects legal-suffix-only and common-word-only queries', () => {
    expect(isLegalSuffixOnly(normalizeText('private limited'))).toBe(true);
    expect(isLegalSuffixOnly(normalizeText('Pvt. Ltd.'))).toBe(true);
    expect(isLegalSuffixOnly(normalizeText('LLP'))).toBe(true);
    expect(isLegalSuffixOnly(normalizeText('India'))).toBe(false);
    expect(isCommonWordOnly(normalizeText('India'))).toBe(true);
    expect(isCommonWordOnly(normalizeText('India Private Limited'))).toBe(true);
    expect(isCommonWordOnly(normalizeText('Girnar India'))).toBe(false);
  });

  it('computes word-length edit thresholds correctly', () => {
    expect(maxEditsForToken('a')).toBe(0);
    expect(maxEditsForToken('pvt')).toBe(0);
    expect(maxEditsForToken('agro')).toBe(1);
    expect(maxEditsForToken('manthan')).toBe(1);
    expect(maxEditsForToken('sahyadria')).toBe(2);
    expect(maxEditsForToken('healthcare')).toBe(2);
  });

  it('counts adjacent transposition as a single edit in Damerau-Levenshtein', () => {
    expect(damerauLevenshtein('agro', 'argo')).toBe(1);
    expect(damerauLevenshtein('sahyadria', 'sahyadriya')).toBe(1);
    expect(damerauLevenshtein('helthcare', 'healthcare')).toBe(1);
    expect(damerauLevenshtein('tehcnologies', 'technologies')).toBe(1);
    expect(damerauLevenshtein('abc', 'xyz', 1)).toBe(2);
  });

  it('identifies partial CIN number queries from 2 characters with digits', () => {
    expect(isPartialNumberQuery('1', '1')).toBe(false);
    expect(isPartialNumberQuery('91', '91')).toBe(true);
    expect(isPartialNumberQuery('U9', 'U9')).toBe(true);
    expect(isPartialNumberQuery('100', '100')).toBe(true);
    expect(isPartialNumberQuery('1004', '1004')).toBe(true);
    expect(isPartialNumberQuery('U91543 WB', 'U91543WB')).toBe(true);
    expect(isPartialNumberQuery('WB', 'WB')).toBe(false);
    expect(isPartialNumberQuery('everline', 'EVERLINE')).toBe(false);
  });
});
