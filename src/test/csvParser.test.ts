import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCompaniesCsv } from '../lib/csvParser.ts';
import { SYNTHETIC_CSV_MALFORMED } from './fixtures.ts';

const REAL_CSV_PATH = path.resolve(
  import.meta.dirname,
  '../../public/data/companies.csv',
);

describe('csvParser', () => {
  it('parses the real companies.csv with all 600 records intact', () => {
    const csvText = fs.readFileSync(REAL_CSV_PATH, 'utf8');
    const result = parseCompaniesCsv(csvText);

    expect(result.headerMismatch).toEqual([]);
    expect(result.unusableRows).toEqual([]);
    expect(result.records).toHaveLength(600);
    expect(result.totalDataRows).toBe(600);
    expect(result.emptyRowsSkipped).toBe(1);

    const uniqueIds = new Set(result.records.map((r) => r.id));
    expect(uniqueIds.size).toBe(600);

    const quillon = result.records.find(
      (r) => r.companyNumber === 'U91543WB1991PTC100411',
    );
    expect(quillon).toEqual({
      id: 'U91543WB1991PTC100411',
      rowNumber: 4,
      companyNumber: 'U91543WB1991PTC100411',
      name: 'Quillon Agro India Private Limited',
      oldName: 'Everline Foods Pvt Ltd',
      state: 'West Bengal',
      incorporated: '1991-10-04',
      status: 'Active',
      paidUpCapitalInr: 47400000,
      rawPaidUpCapitalInr: '47400000',
      hasMissingFields: false,
    });
  });

  it('handles quoted commas, escaped quotes, Unicode, empty rows, missing fields, and malformed rows', () => {
    const result = parseCompaniesCsv(SYNTHETIC_CSV_MALFORMED);

    expect(result.headerMismatch).toEqual([]);
    expect(result.emptyRowsSkipped).toBe(2);
    // Two unusable rows: 3-column broken row + row missing both CIN and name
    expect(result.unusableRows).toHaveLength(2);
    expect(result.unusableRows[0]?.rowNumber).toBe(4);
    expect(result.unusableRows[1]?.rowNumber).toBe(7);

    // Valid + partial-field records kept without dropping silently
    expect(result.records).toHaveLength(7);

    const quotedComma = result.records.find(
      (r) => r.companyNumber === 'U11111MH2020PTC000001' && r.rowNumber === 1,
    );
    expect(quotedComma?.name).toBe('Acme, Exports & Co. Private Limited');
    expect(quotedComma?.oldName).toBe('Old Acme Pvt Ltd');

    const missingCin = result.records.find(
      (r) => r.name === 'Missing CIN Company',
    );
    expect(missingCin?.companyNumber).toBe('');
    expect(missingCin?.id).toBe('row-5');
    expect(missingCin?.hasMissingFields).toBe(true);

    const missingName = result.records.find(
      (r) => r.companyNumber === 'U33333TN2015PLC000003',
    );
    expect(missingName?.name).toBe('');
    expect(missingName?.paidUpCapitalInr).toBeNull();
    expect(missingName?.rawPaidUpCapitalInr).toBe('not-a-number');
    expect(missingName?.hasMissingFields).toBe(true);

    const unicode = result.records.find(
      (r) => r.companyNumber === 'U44444WB2021PTC000004',
    );
    expect(unicode?.name).toBe('Café & Résumé Technologies Private Limited');

    const sparse = result.records.find(
      (r) => r.companyNumber === 'U55555GJ2017PTC000005',
    );
    expect(sparse?.state).toBe('');
    expect(sparse?.incorporated).toBe('');
    expect(sparse?.paidUpCapitalInr).toBeNull();
    expect(sparse?.hasMissingFields).toBe(true);

    const dupCin = result.records.find(
      (r) => r.name === 'Duplicate CIN Company',
    );
    expect(dupCin?.id).toBe('U11111MH2020PTC000001#10');

    const escapedQuote = result.records.find(
      (r) => r.companyNumber === 'U66666MH2020PTC000006',
    );
    expect(escapedQuote?.name).toBe('Quoted "Name" Private Limited');
  });

  it('handles empty input and header mismatch without throwing', () => {
    const empty = parseCompaniesCsv('');
    expect(empty.records).toEqual([]);
    expect(empty.headerMismatch.length).toBe(7);

    const badHeaders = parseCompaniesCsv('foo,bar\n1,2');
    expect(badHeaders.headerMismatch.length).toBe(7);
  });
});
