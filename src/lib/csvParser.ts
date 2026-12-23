import Papa from 'papaparse';
import {
  EXPECTED_CSV_HEADERS,
  type CompanyRecord,
  type CsvParseResult,
  type UnusableRow,
} from '../types/company.ts';

function cleanCell(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function parsePaidUpCapital(raw: string): {
  value: number | null;
  invalid: boolean;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, invalid: false };

  const normalized = trimmed.replace(/,/g, '');
  if (!/^\d+$/.test(normalized)) {
    return { value: null, invalid: true };
  }

  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed)) {
    return { value: null, invalid: true };
  }

  return { value: parsed, invalid: false };
}

function isCompletelyEmptyRow(cells: string[]): boolean {
  return cells.every((cell) => cell.trim() === '');
}

/**
 * Parses the companies CSV using PapaParse.
 * - Preserves original supplied values (names, CINs, states, statuses).
 * - Skips completely empty rows cleanly.
 * - Records malformed or unidentifiable rows in `unusableRows` instead of
 *   crashing or dropping them silently.
 * - Keeps partially populated rows with missing non-identity fields so the UI
 *   can show a neutral dash without inventing values.
 */
export function parseCompaniesCsv(csvText: string): CsvParseResult {
  const cleanedText = csvText.replace(/^\uFEFF/, '');

  if (!cleanedText.trim()) {
    return {
      records: [],
      unusableRows: [],
      emptyRowsSkipped: 0,
      totalDataRows: 0,
      headerMismatch: [...EXPECTED_CSV_HEADERS],
    };
  }

  const parsed = Papa.parse<string[]>(cleanedText, {
    header: false,
    skipEmptyLines: false,
  });

  const rows = parsed.data;
  if (rows.length === 0) {
    return {
      records: [],
      unusableRows: [],
      emptyRowsSkipped: 0,
      totalDataRows: 0,
      headerMismatch: [...EXPECTED_CSV_HEADERS],
    };
  }

  const headerRow = (rows[0] ?? []).map((cell) =>
    cleanCell(cell).replace(/^\uFEFF/, ''),
  );
  const headerIndex = new Map<string, number>();
  headerRow.forEach((header, idx) => {
    if (header && !headerIndex.has(header)) {
      headerIndex.set(header, idx);
    }
  });

  const headerMismatch = EXPECTED_CSV_HEADERS.filter(
    (expected) => !headerIndex.has(expected),
  );

  const errorsByRow = new Map<number, string[]>();
  for (const err of parsed.errors) {
    if (typeof err.row === 'number') {
      const existing = errorsByRow.get(err.row) ?? [];
      existing.push(err.message);
      errorsByRow.set(err.row, existing);
    }
  }

  const records: CompanyRecord[] = [];
  const unusableRows: UnusableRow[] = [];
  const seenIds = new Set<string>();
  let emptyRowsSkipped = 0;
  let totalDataRows = 0;

  const getColumn = (row: string[], header: string): string => {
    const idx = headerIndex.get(header);
    if (idx === undefined) return '';
    return cleanCell(row[idx]);
  };

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    if (isCompletelyEmptyRow(row)) {
      emptyRowsSkipped += 1;
      continue;
    }

    totalDataRows += 1;
    const dataRowNumber = i; // 1-based data row (header is row 0)
    const rowErrors = errorsByRow.get(i);

    if (rowErrors && rowErrors.length > 0) {
      unusableRows.push({
        rowNumber: dataRowNumber,
        reason: `Malformed CSV row: ${rowErrors[0]}`,
        rawPreview: row.join(',').slice(0, 120),
      });
      continue;
    }

    if (headerRow.length > 0 && row.length !== headerRow.length) {
      const diff =
        row.length < headerRow.length
          ? `expected ${headerRow.length} columns, found ${row.length}`
          : `expected ${headerRow.length} columns, found ${row.length}`;
      unusableRows.push({
        rowNumber: dataRowNumber,
        reason: `Column count mismatch (${diff})`,
        rawPreview: row.join(',').slice(0, 120),
      });
      continue;
    }

    const companyNumber = getColumn(row, 'company_number');
    const name = getColumn(row, 'name');
    const oldName = getColumn(row, 'old_name');
    const state = getColumn(row, 'state');
    const incorporated = getColumn(row, 'incorporated');
    const status = getColumn(row, 'status');
    const rawPaidUpCapitalInr = getColumn(row, 'paid_up_capital_inr');

    if (!companyNumber && !name) {
      unusableRows.push({
        rowNumber: dataRowNumber,
        reason: 'Missing both company_number and name',
        rawPreview: row.join(',').slice(0, 120),
      });
      continue;
    }

    const capital = parsePaidUpCapital(rawPaidUpCapitalInr);
    const hasMissingFields =
      !companyNumber ||
      !name ||
      !state ||
      !incorporated ||
      !status ||
      !rawPaidUpCapitalInr ||
      capital.invalid;

    let id = companyNumber || `row-${dataRowNumber}`;
    if (seenIds.has(id)) {
      id = `${id}#${dataRowNumber}`;
    }
    seenIds.add(id);

    records.push({
      id,
      rowNumber: dataRowNumber,
      companyNumber,
      name,
      oldName,
      state,
      incorporated,
      status,
      paidUpCapitalInr: capital.value,
      rawPaidUpCapitalInr,
      hasMissingFields,
    });
  }

  return {
    records,
    unusableRows,
    emptyRowsSkipped,
    totalDataRows,
    headerMismatch: [...headerMismatch],
  };
}
