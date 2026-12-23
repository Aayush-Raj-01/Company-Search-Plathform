import { useCallback, useEffect, useMemo, useState } from 'react';
import { parseCompaniesCsv } from '../lib/csvParser.ts';
import { deriveFilterOptions } from '../lib/filters.ts';
import { buildSearchIndex, type SearchIndex } from '../lib/searchEngine.ts';
import type { CsvParseResult, FilterOptions } from '../types/company.ts';

const DATASET_URL = '/data/companies.csv';

export interface CompanyDataState {
  status: 'loading' | 'ready' | 'error';
  errorMessage: string | null;
  parseResult: CsvParseResult | null;
  index: SearchIndex | null;
  filterOptions: FilterOptions;
  retry: () => void;
}

const EMPTY_OPTIONS: FilterOptions = { states: [], statuses: [] };

export function useCompanyData(url = DATASET_URL): CompanyDataState {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      setStatus('loading');
      setErrorMessage(null);

      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }

        const csvText = await response.text();
        if (cancelled) return;

        const parsed = parseCompaniesCsv(csvText);
        if (parsed.headerMismatch.length > 0 && parsed.records.length === 0) {
          throw new Error(
            `CSV header mismatch. Missing columns: ${parsed.headerMismatch.join(', ')}`,
          );
        }

        if (parsed.headerMismatch.length > 0) {
          console.warn(
            '[COMPFIL Company Search] Missing CSV columns:',
            parsed.headerMismatch,
          );
        }
        if (parsed.unusableRows.length > 0) {
          console.warn(
            `[COMPFIL Company Search] Skipped ${parsed.unusableRows.length} unusable CSV row(s):`,
            parsed.unusableRows,
          );
        }

        setParseResult(parsed);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        console.error('[COMPFIL Company Search] Failed to load dataset:', err);
        setErrorMessage(
          'We could not load the company dataset right now. Check your connection and try again.',
        );
        setStatus('error');
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [url, attempt]);

  const index = useMemo(() => {
    if (!parseResult) return null;
    return buildSearchIndex(parseResult.records);
  }, [parseResult]);

  const filterOptions = useMemo(() => {
    if (!parseResult) return EMPTY_OPTIONS;
    return deriveFilterOptions(parseResult.records);
  }, [parseResult]);

  const retry = useCallback(() => {
    setAttempt((prev) => prev + 1);
  }, []);

  return {
    status,
    errorMessage,
    parseResult,
    index,
    filterOptions,
    retry,
  };
}
