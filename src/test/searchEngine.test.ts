import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCompaniesCsv } from '../lib/csvParser.ts';
import {
  applyFilters,
  deriveFacetedFilterOptions,
  deriveFilterOptions,
} from '../lib/filters.ts';
import { MAX_QUERY_LENGTH } from '../lib/normalization.ts';
import { compareCompaniesBySort } from '../lib/ranking.ts';
import { buildSearchIndex, evaluateSearch } from '../lib/searchEngine.ts';
import { SYNTHETIC_COMPANIES } from './fixtures.ts';

const REAL_CSV_PATH = path.resolve(
  import.meta.dirname,
  '../../public/data/companies.csv',
);
const csvText = fs.readFileSync(REAL_CSV_PATH, 'utf8');
const parsed = parseCompaniesCsv(csvText);
const realIndex = buildSearchIndex(parsed.records);

describe('searchEngine — acceptance cases on real CSV', () => {
  it('finds Quillon Agro India Private Limited first for CIN regardless of case and spacing', () => {
    const outcome = evaluateSearch(realIndex, '  u91543 wb 1991 ptc 100411 ');
    expect(outcome.kind).toBe('matches');
    expect(outcome.matches[0]?.company.companyNumber).toBe(
      'U91543WB1991PTC100411',
    );
    expect(outcome.matches[0]?.company.name).toBe(
      'Quillon Agro India Private Limited',
    );
    expect(outcome.matches[0]?.tier).toBe(1);
    expect(outcome.matches[0]?.label).toBe('Company number match');
    expect(outcome.matches[0]?.numberHighlights).toEqual([
      { start: 0, end: 21 },
    ]);
  });

  it('finds Quillon Agro India Private Limited via previous name "everline foods"', () => {
    const outcome = evaluateSearch(realIndex, 'everline foods');
    expect(outcome.kind).toBe('matches');
    const quillon = outcome.matches.find(
      (m) => m.company.companyNumber === 'U91543WB1991PTC100411',
    );
    expect(quillon).toBeDefined();
    expect(outcome.matches[0]?.company.companyNumber).toBe(
      'U91543WB1991PTC100411',
    );
    expect(quillon?.matchedField).toBe('oldName');
    expect(quillon?.tier).toBe(5);
    expect(quillon?.label).toBe('Matched previous name');
    expect(quillon?.oldNameHighlights.length).toBeGreaterThan(0);
    expect(quillon?.nameHighlights).toEqual([]);
  });

  it('ranks current exact Udayan Healthcare Limited ahead of former-name match Vasundhra Packaging Limited', () => {
    const outcome = evaluateSearch(realIndex, 'Udayan Healthcare Limited');
    expect(outcome.kind).toBe('matches');
    const topThree = outcome.matches.slice(0, 3);
    expect(topThree.map((m) => m.company.companyNumber)).toEqual([
      'U36867UP2001PLC136990',
      'U42279DL2015PLC104384',
      'U86586MH2014PLC102740',
    ]);
    expect(topThree[0]?.tier).toBe(2);
    expect(topThree[1]?.tier).toBe(2);
    expect(topThree[2]?.tier).toBe(3);
    expect(topThree[2]?.matchedField).toBe('oldName');
    expect(topThree[2]?.label).toBe('Matched previous name');
    expect(topThree[2]?.company.name).toBe('Vasundhra Packaging Limited');

    // Limited and Private Limited remain distinct entities
    const privateOnes = outcome.matches.filter(
      (m) => m.company.name === 'Udayan Healthcare Private Limited',
    );
    expect(privateOnes.length).toBe(2);
    expect(privateOnes.every((m) => m.tier === 4)).toBe(true);
  });

  it('keeps both Devgiri Agro Private Limited companies in Uttar Pradesh distinct', () => {
    const outcome = evaluateSearch(realIndex, 'Devgiri Agro Private Limited');
    expect(outcome.kind).toBe('matches');
    const upMatches = applyFilters(
      outcome.matches,
      (m) => m.company,
      { states: ['Uttar Pradesh'], statuses: [] },
    );
    expect(upMatches.map((m) => m.company.companyNumber).sort()).toEqual([
      'U68945UP1997PTC109727',
      'U83523UP2008PTC136853',
    ]);
    expect(upMatches[0]?.company.incorporated).not.toBe(
      upMatches[1]?.company.incorporated,
    );
  });

  it('handles double typos in "sahyadria helthcare" and returns all three companies', () => {
    const outcome = evaluateSearch(realIndex, 'sahyadria helthcare');
    expect(outcome.kind).toBe('matches');
    const topCins = outcome.matches
      .slice(0, 3)
      .map((m) => m.company.companyNumber);
    expect(topCins).toContain('U17981RJ2009PTC100822');
    expect(topCins).toContain('U29020RJ1998PTC111234');
    expect(topCins).toContain('U77904TG2017PTC148772');
    expect(outcome.matches[0]?.tier).toBe(8);
    expect(outcome.matches[0]?.label).toBe('Close match, check spelling');
  });

  it('ranks Girnar Infra (India) Limited first for "girnar infra india"', () => {
    const outcome = evaluateSearch(realIndex, 'girnar infra india');
    expect(outcome.kind).toBe('matches');
    expect(outcome.matches[0]?.company.companyNumber).toBe(
      'U75355DL2019PLC103562',
    );
    expect(outcome.matches[0]?.company.name).toBe(
      'Girnar Infra (India) Limited',
    );
    // "Girnar Infra Private Limited" lacks "india" so must not match
    expect(
      outcome.matches.some(
        (m) => m.company.companyNumber === 'U67470KL2012PTC111371',
      ),
    ).toBe(false);
  });

  it('returns Manthan Logistics companies regardless of word order', () => {
    const outcome = evaluateSearch(realIndex, 'logistics manthan');
    expect(outcome.kind).toBe('matches');
    expect(outcome.matches.length).toBe(7);
    expect(
      outcome.matches.every((m) =>
        m.company.name.toLowerCase().includes('manthan logistics'),
      ),
    ).toBe(true);
    expect(outcome.matches[0]?.tier).toBe(7);
  });

  it('prompts for a distinctive word on legal-suffix-only and common-only queries', () => {
    expect(evaluateSearch(realIndex, 'private limited').kind).toBe(
      'suffix_only',
    );
    expect(evaluateSearch(realIndex, 'Pvt. Ltd.').kind).toBe('suffix_only');
    expect(evaluateSearch(realIndex, 'india').kind).toBe('common_only');
    expect(evaluateSearch(realIndex, 'india private limited').kind).toBe(
      'common_only',
    );
  });

  it('returns clean no-result state for "zzqxv"', () => {
    const outcome = evaluateSearch(realIndex, 'zzqxv');
    expect(outcome.kind).toBe('no_match');
    expect(outcome.matches).toEqual([]);
    expect(outcome.didYouMeanNumbers).toEqual([]);
    expect(outcome.weakCandidates).toEqual([]);
  });
});

describe('searchEngine — edge cases, filters, and ranking invariants', () => {
  it('handles missing letters, extra letters, transpositions, punctuation, and extra spaces', () => {
    const missing = evaluateSearch(realIndex, '  quilon   agro ');
    expect(missing.kind).toBe('matches');
    expect(missing.matches[0]?.company.name).toBe(
      'Quillon Agro Private Limited',
    );
    expect(
      missing.matches.some(
        (m) => m.company.companyNumber === 'U91543WB1991PTC100411',
      ),
    ).toBe(true);

    const extra = evaluateSearch(realIndex, 'quilllon   agroo   india');
    expect(extra.kind).toBe('matches');
    expect(extra.matches[0]?.company.name).toBe(
      'Quillon Agro India Private Limited',
    );
    expect(
      extra.matches.some(
        (m) => m.company.companyNumber === 'U91543WB1991PTC100411',
      ),
    ).toBe(true);

    const swapped = evaluateSearch(realIndex, 'manhtan logistcis');
    expect(swapped.kind).toBe('matches');
    expect(swapped.matches.length).toBeGreaterThanOrEqual(7);
  });

  it('treats 1-character queries as prefix-only with no fuzzy noise', () => {
    const outcome = evaluateSearch(realIndex, 'q');
    expect(outcome.kind).toBe('matches');
    expect(
      outcome.matches.every(
        (m) =>
          (m.matchedField === 'name' &&
            m.company.name.toLowerCase().startsWith('q')) ||
          (m.matchedField === 'oldName' &&
            m.company.oldName.toLowerCase().startsWith('q')),
      ),
    ).toBe(true);
  });

  it('allows partial CIN matching from 2 characters while keeping 1-char queries prefix-only', () => {
    expect(evaluateSearch(realIndex, '9').kind).toBe('no_match');

    const twoDigits = evaluateSearch(realIndex, '91');
    expect(twoDigits.kind).toBe('matches');
    expect(twoDigits.matches.length).toBe(58);
    expect(twoDigits.matches[0]?.company.companyNumber).toContain('91');
    expect(twoDigits.matches[0]?.numberHighlights.length).toBe(1);

    const twoCharPrefix = evaluateSearch(realIndex, 'U9');
    expect(twoCharPrefix.kind).toBe('matches');
    expect(twoCharPrefix.matches.length).toBe(73);
    expect(
      twoCharPrefix.matches.every((m) =>
        m.company.companyNumber.startsWith('U9'),
      ),
    ).toBe(true);

    const threeDigits = evaluateSearch(realIndex, '100');
    expect(threeDigits.kind).toBe('matches');
    expect(threeDigits.matches.length).toBe(10);

    const partial = evaluateSearch(realIndex, '100411');
    expect(partial.kind).toBe('matches');
    expect(partial.matches[0]?.company.companyNumber).toBe(
      'U91543WB1991PTC100411',
    );
    expect(partial.matches[0]?.tier).toBe(7);
    expect(partial.matches[0]?.numberHighlights).toEqual([
      { start: 15, end: 21 },
    ]);
  });

  it('shows 1-edit CIN typos separately as Did you mean only for 18+ chars', () => {
    const typo = evaluateSearch(realIndex, 'U91543WB1991PTC100412');
    expect(typo.kind).toBe('no_match');
    expect(typo.matches).toEqual([]);
    expect(typo.didYouMeanNumbers.map((d) => d.company.companyNumber)).toEqual([
      'U91543WB1991PTC100411',
    ]);

    const shortTypo = evaluateSearch(realIndex, 'U91543WB1991PTC10');
    expect(shortTypo.didYouMeanNumbers).toEqual([]);
  });

  it('does not text-match state or status names', () => {
    expect(evaluateSearch(realIndex, 'Maharashtra').kind).toBe('no_match');
    expect(evaluateSearch(realIndex, 'Active').kind).toBe('no_match');
    expect(evaluateSearch(realIndex, 'Strike Off').kind).toBe('no_match');
  });

  it('handles symbols-only, empty, and overly long queries safely', () => {
    expect(evaluateSearch(realIndex, '').kind).toBe('all');
    expect(evaluateSearch(realIndex, '   ').kind).toBe('all');
    expect(evaluateSearch(realIndex, '!!! --- @@@ ...').kind).toBe(
      'empty_after_normalization',
    );

    const longQuery = 'a'.repeat(MAX_QUERY_LENGTH + 1);
    const longOutcome = evaluateSearch(realIndex, longQuery);
    expect(longOutcome.kind).toBe('too_long');
    expect(longOutcome.query).toBe(longQuery);
    expect(longOutcome.matches).toEqual([]);
  });

  it('produces deterministic ordering across repeated runs', () => {
    const first = evaluateSearch(realIndex, 'trading').matches.map(
      (m) => m.company.id,
    );
    const second = evaluateSearch(realIndex, 'trading').matches.map(
      (m) => m.company.id,
    );
    expect(first).toEqual(second);
  });

  it('derives deduplicated sorted filters and applies them accurately alone and combined', () => {
    const options = deriveFilterOptions(parsed.records);
    expect(options.states).toHaveLength(10);
    expect(options.statuses.map((s) => s.value)).toEqual([
      'Active',
      'Amalgamated',
      'Strike Off',
      'Under Liquidation',
    ]);
    expect(options.statuses.reduce((sum, s) => sum + s.count, 0)).toBe(600);

    const stateOnly = applyFilters(
      parsed.records,
      (c) => c,
      { states: ['Telangana'], statuses: [] },
    );
    expect(stateOnly.length).toBe(45);

    const multiState = applyFilters(
      parsed.records,
      (c) => c,
      { states: ['Telangana', 'Kerala'], statuses: [] },
    );
    expect(multiState.length).toBe(45 + 52);

    const statusOnly = applyFilters(
      parsed.records,
      (c) => c,
      { states: [], statuses: ['Active'] },
    );
    expect(statusOnly.length).toBe(339);

    const multiStatus = applyFilters(
      parsed.records,
      (c) => c,
      { states: [], statuses: ['Strike Off', 'Under Liquidation'] },
    );
    expect(multiStatus.length).toBe(85 + 85);

    const combined = applyFilters(
      parsed.records,
      (c) => c,
      { states: ['Telangana', 'Kerala'], statuses: ['Active', 'Amalgamated'] },
    );
    expect(
      combined.every(
        (c) =>
          (c.state === 'Telangana' || c.state === 'Kerala') &&
          (c.status === 'Active' || c.status === 'Amalgamated'),
      ),
    ).toBe(true);
    expect(combined.length).toBeGreaterThan(0);

    // Faceted counts: State counts reflect selected Status, Status counts reflect selected State
    const facets = deriveFacetedFilterOptions(
      options,
      parsed.records,
      (c) => c,
      { states: ['Telangana'], statuses: ['Active'] },
    );
    const tgFacet = facets.states.find((s) => s.value === 'Telangana');
    const expectedTgActive = parsed.records.filter(
      (c) => c.state === 'Telangana' && c.status === 'Active',
    ).length;
    expect(tgFacet?.count).toBe(expectedTgActive);
    const statusFacetSum = facets.statuses.reduce((sum, s) => sum + s.count, 0);
    expect(statusFacetSum).toBe(45);
  });

  it('keeps distinct companies with similar names separate on synthetic fixtures', () => {
    const synIndex = buildSearchIndex(SYNTHETIC_COMPANIES);
    const outcome = evaluateSearch(synIndex, 'Acme Exports Private Limited');
    expect(outcome.matches.map((m) => [m.company.id, m.tier, m.matchedField])).toEqual([
      ['U11111MH2020PTC000001', 2, 'name'],
      ['U33333MH2018PTC000003', 3, 'oldName'],
    ]);
  });

  it('sorts deterministically across name, incorporation date, capital, state, and CIN with missing values last', () => {
    const withMissing = [
      ...SYNTHETIC_COMPANIES,
      {
        id: 'row-missing',
        rowNumber: 4,
        companyNumber: '',
        name: 'Missing Fields Co',
        oldName: '',
        state: '',
        incorporated: '',
        status: 'Active',
        paidUpCapitalInr: null,
        rawPaidUpCapitalInr: '',
        hasMissingFields: true,
      },
    ];

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'name_desc'))
        .map((c) => c.id),
    ).toEqual([
      'row-missing',
      'U33333MH2018PTC000003',
      'U22222DL2019PTC000002',
      'U11111MH2020PTC000001',
    ]);

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'incorporated_desc'))
        .map((c) => c.id),
    ).toEqual([
      'U11111MH2020PTC000001',
      'U22222DL2019PTC000002',
      'U33333MH2018PTC000003',
      'row-missing',
    ]);

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'incorporated_asc'))
        .map((c) => c.id),
    ).toEqual([
      'U33333MH2018PTC000003',
      'U22222DL2019PTC000002',
      'U11111MH2020PTC000001',
      'row-missing',
    ]);

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'capital_desc'))
        .map((c) => c.id),
    ).toEqual([
      'U22222DL2019PTC000002',
      'U11111MH2020PTC000001',
      'U33333MH2018PTC000003',
      'row-missing',
    ]);

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'capital_asc'))
        .map((c) => c.id),
    ).toEqual([
      'U33333MH2018PTC000003',
      'U11111MH2020PTC000001',
      'U22222DL2019PTC000002',
      'row-missing',
    ]);

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'state_asc'))
        .map((c) => c.id),
    ).toEqual([
      'U22222DL2019PTC000002',
      'U11111MH2020PTC000001',
      'U33333MH2018PTC000003',
      'row-missing',
    ]);

    expect(
      [...withMissing]
        .sort((a, b) => compareCompaniesBySort(a, b, 'cin_asc'))
        .map((c) => c.id),
    ).toEqual([
      'U11111MH2020PTC000001',
      'U22222DL2019PTC000002',
      'U33333MH2018PTC000003',
      'row-missing',
    ]);
  });
});
