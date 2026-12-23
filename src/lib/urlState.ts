import { isSortMode } from './ranking.ts';
import type { SortMode, UrlSearchState } from '../types/company.ts';

function readUniqueParams(params: URLSearchParams, key: string): string[] {
  const seen = new Set<string>();
  const values: string[] = [];
  for (const raw of params.getAll(key)) {
    const trimmed = raw.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      values.push(trimmed);
    }
  }
  return values.sort((a, b) => a.localeCompare(b, 'en'));
}

export function parseUrlSearchState(search: string): UrlSearchState {
  const params = new URLSearchParams(search);
  const query = params.get('q') ?? '';
  const states = readUniqueParams(params, 'state');
  const statuses = readUniqueParams(params, 'status');
  const sortParam = params.get('sort');
  const sort: SortMode | null = isSortMode(sortParam) ? sortParam : null;
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  return {
    query,
    states,
    statuses,
    sort,
    page,
  };
}

export function buildUrlSearchParams(state: UrlSearchState): string {
  const params = new URLSearchParams();

  if (state.query.trim().length > 0 || state.query.length > 0) {
    params.set('q', state.query);
  }
  for (const st of state.states) {
    params.append('state', st);
  }
  for (const status of state.statuses) {
    params.append('status', status);
  }
  if (state.sort) {
    params.set('sort', state.sort);
  }
  if (state.page > 1) {
    params.set('page', String(state.page));
  }

  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}
