import fs from 'node:fs';
import path from 'node:path';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App.tsx';
import { MAX_QUERY_LENGTH } from '../lib/normalization.ts';
import { SYNTHETIC_CSV_MALFORMED } from './fixtures.ts';

const REAL_CSV_PATH = path.resolve(
  import.meta.dirname,
  '../../public/data/companies.csv',
);
const realCsvText = fs.readFileSync(REAL_CSV_PATH, 'utf8');

function mockFetchCsv(text: string, ok = true, status = 200) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok,
    status,
    statusText: ok ? 'OK' : 'Server Error',
    text: async () => text,
  } as Response);
}

function mockMatchMedia(desktop = true, prefersDark = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => {
      const matches = query.includes('prefers-reduced-motion')
        ? true
        : query.includes('min-width: 1024px')
          ? desktop
          : query.includes('prefers-color-scheme: dark')
            ? prefersDark
            : false;
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });
}

describe('App integration', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    window.localStorage.clear();
    document.documentElement.dataset.theme = 'light';
    mockMatchMedia(true, false);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('shows branded loading state then renders all 600 companies with no demo data tag', async () => {
    let resolveText!: (value: string) => void;
    const textPromise = new Promise<string>((resolve) => {
      resolveText = resolve;
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: () => textPromise,
    } as Response);

    render(<App />);
    expect(
      screen.getByRole('status', { name: /loading company dataset/i }),
    ).toBeInTheDocument();

    act(() => {
      resolveText(realCsvText);
    });

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Page 1 of 30')).toBeInTheDocument();
    expect(screen.queryByText(/demo data/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/demo record/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Total companies')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Example searches')).not.toBeInTheDocument();
  });

  it('shows clear error state with Retry on CSV load failure and recovers', async () => {
    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        text: async () => '',
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => realCsvText,
      } as Response);

    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(
      within(alert).getByText(/Unable to load company records/i),
    ).toBeInTheDocument();
    expect(consoleSpy).toHaveBeenCalled();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('surfaces count of malformed CSV rows instead of silently dropping them', async () => {
    const warnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    mockFetchCsv(SYNTHETIC_CSV_MALFORMED);

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText(/2 malformed rows in the CSV could not be used/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Showing all 7 companies/i)).toBeInTheDocument();
    expect(warnSpy).toHaveBeenCalled();
  });

  it('debounces search input by 300ms and clears immediately', async () => {
    mockFetchCsv(realCsvText);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    vi.useFakeTimers();
    const input = screen.getByRole('textbox', {
      name: /search companies/i,
    });

    fireEvent.change(input, { target: { value: 'everline foods' } });
    expect(input).toHaveValue('everline foods');
    expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(screen.getByText(/1 company found/i)).toBeInTheDocument();
    expect(
      screen.getAllByText('Quillon Agro India Private Limited').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Matched previous name')).not.toBeInTheDocument();
    expect(screen.getAllByText(/Previously:/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /clear search query/i }));
    expect(input).toHaveValue('');
    expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
  });

  it('supports multi-select State and Status filters with OR/AND, type-to-find, chip removal, and page reset', async () => {
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Page 1 of 30')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /next page/i }));
    expect(screen.getByText('Page 2 of 30')).toBeInTheDocument();

    // Open State multi-select, type to find, select Kerala + Telangana (OR)
    await user.click(screen.getByRole('button', { name: /State: All/i }));
    const stateDialog = screen.getByRole('dialog', { name: /Filter by State/i });
    const findState = within(stateDialog).getByRole('textbox', {
      name: /Find state options/i,
    });
    await user.type(findState, 'ker');
    await user.click(within(stateDialog).getByLabelText(/Kerala/i));
    // Resets back to page 1 immediately
    expect(screen.getByText(/52 companies after filtering/i)).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();

    await user.clear(findState);
    await user.type(findState, 'tel');
    await user.click(within(stateDialog).getByLabelText(/Telangana/i));
    // Kerala (52) OR Telangana (45) = 97
    expect(screen.getByText(/97 companies after filtering/i)).toBeInTheDocument();
    await user.keyboard('{Escape}');

    // Combine with Status multi-select (AND with State)
    await user.click(screen.getByRole('button', { name: /Status: All/i }));
    const statusDialog = screen.getByRole('dialog', {
      name: /Filter by Status/i,
    });
    await user.click(within(statusDialog).getByLabelText(/Strike Off/i));
    await user.keyboard('{Escape}');

    // Active chips rendered for every selection
    const activeRegion = screen.getByLabelText('Active filters');
    expect(within(activeRegion).getByText('State: Kerala')).toBeInTheDocument();
    expect(
      within(activeRegion).getByText('State: Telangana'),
    ).toBeInTheDocument();
    expect(
      within(activeRegion).getByText('Status: Strike Off'),
    ).toBeInTheDocument();

    // Remove one State chip -> updates immediately
    await user.click(
      within(activeRegion).getByRole('button', {
        name: /Remove state filter Telangana/i,
      }),
    );
    expect(
      within(activeRegion).queryByText('State: Telangana'),
    ).not.toBeInTheDocument();

    // Zero-filter-match message with query + unfiltered count
    const input = screen.getByRole('textbox', { name: /search companies/i });
    await user.type(input, 'logistics manthan');
    await waitFor(() => {
      expect(
        screen.getByText(/No companies match with the selected filters/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/without filters/i)).toHaveTextContent(
      /7 companies match “logistics manthan” without filters/i,
    );

    await user.click(screen.getByRole('button', { name: /^Clear filters$/i }));
    await waitFor(() => {
      expect(screen.getByText(/7 companies found/i)).toBeInTheDocument();
    });
  });

  it('remembers Line/Card view switch while preserving active filter', async () => {
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Status: All/i }));
    const statusDialog = screen.getByRole('dialog', {
      name: /Filter by Status/i,
    });
    await user.click(within(statusDialog).getByLabelText(/Active/i));
    await user.keyboard('{Escape}');
    expect(screen.getByText(/339 companies after filtering/i)).toBeInTheDocument();

    // Default Line view at >=1024px
    const container = document.querySelector('[data-results-container]');
    expect(container?.getAttribute('data-view-mode')).toBe('line');

    // Switch to Card view keeping filter & query intact
    const viewGroup = screen.getByRole('group', { name: 'Result view' });
    await user.click(within(viewGroup).getByRole('button', { name: /Card/i }));
    expect(container?.getAttribute('data-view-mode')).toBe('card');
    expect(screen.getByText(/339 companies after filtering/i)).toBeInTheDocument();
    expect(window.localStorage.getItem('compfil-view')).toBe('card');

    // Remembers Card view after reload
    unmount();
    render(<App />);
    await waitFor(() => {
      expect(
        document
          .querySelector('[data-results-container]')
          ?.getAttribute('data-view-mode'),
      ).toBe('card');
    });
  });

  it('forces Card view without a switch below 1024px', async () => {
    mockMatchMedia(false, false);
    mockFetchCsv(realCsvText);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });
    expect(
      screen.queryByRole('group', { name: 'Result view' }),
    ).not.toBeInTheDocument();
    expect(
      document
        .querySelector('[data-results-container]')
        ?.getAttribute('data-view-mode'),
    ).toBe('card');
  });

  it('defaults to Light theme and switches Light, Dark, and System themes with persistence', async () => {
    mockMatchMedia(true, true);
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    const themeGroup = screen.getByRole('group', { name: 'Color theme' });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(
      within(themeGroup).getByRole('button', { name: 'Light theme' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(themeGroup).getByRole('button', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('compfil-theme')).toBe('dark');

    await user.click(within(themeGroup).getByRole('button', { name: 'Light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('compfil-theme')).toBe('light');

    await user.click(within(themeGroup).getByRole('button', { name: 'System theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('compfil-theme')).toBe('system');
  });

  it('shows suffix prompt, no-result state, and preserves overlong queries untouched', async () => {
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    const input = screen.getByRole('textbox', { name: /search companies/i });

    await user.type(input, 'private limited');
    await waitFor(() => {
      expect(
        screen.getByText(/Add a distinctive word to narrow the search/i),
      ).toBeInTheDocument();
    });

    await user.clear(input);
    await user.type(input, 'zzqxv');
    await waitFor(() => {
      expect(
        screen.getByText(/No matching companies found/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/“zzqxv”/)).toBeInTheDocument();

    const longQuery = 'x'.repeat(MAX_QUERY_LENGTH + 5);
    fireEvent.change(input, { target: { value: longQuery } });
    await waitFor(() => {
      expect(
        screen.getByText(/That search is unusually long/i),
      ).toBeInTheDocument();
    });
    expect(input).toHaveValue(longQuery);
    expect(
      screen.getByText(`${longQuery.length} / ${MAX_QUERY_LENGTH}`),
    ).toBeInTheDocument();
  });

  it('opens company details drawer, shows formatted INR and date, closes on Escape, and returns focus', async () => {
    mockFetchCsv(realCsvText);
    window.history.replaceState(null, '', '/?q=U91543WB1991PTC100411');
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/1 company found/i)).toBeInTheDocument();
    });

    const row = document.querySelector<HTMLElement>('tr[data-result-index="0"]');
    expect(row).not.toBeNull();
    row?.focus();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', {
        name: 'Quillon Agro India Private Limited',
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Everline Foods Pvt Ltd'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('U91543WB1991PTC100411'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('4 Oct 1991')).toBeInTheDocument();
    expect(within(dialog).getByText('₹4,74,00,000')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(row);
  });

  it('supports Ctrl+K focus shortcut and arrow-key navigation into results', async () => {
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    await user.keyboard('{Control>}k{/Control}');
    const input = screen.getByRole('textbox', { name: /search companies/i });
    expect(document.activeElement).toBe(input);

    await user.keyboard('{ArrowDown}');
    const row0 = document.querySelector<HTMLElement>('tr[data-result-index="0"]');
    expect(document.activeElement).toBe(row0);

    await user.keyboard('{ArrowDown}');
    const row1 = document.querySelector<HTMLElement>('tr[data-result-index="1"]');
    expect(document.activeElement).toBe(row1);

    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(input);
  });

  it('shows matching companies when searching a 2-digit company number fragment', async () => {
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    const input = screen.getByRole('textbox', { name: /search companies/i });
    await user.type(input, '91');
    await waitFor(() => {
      expect(screen.getByText(/58 companies found/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
  });

  it('exposes expanded sort options even when browsing without a query and syncs sort to URL', async () => {
    mockFetchCsv(realCsvText);
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Showing all 600 companies/i)).toBeInTheDocument();
    });

    const sortSelect = screen.getByLabelText('Sort');
    expect(
      within(sortSelect).getAllByRole('option').map((o) => o.textContent),
    ).toEqual([
      'Name: A to Z',
      'Name: Z to A',
      'Newest incorporated',
      'Oldest incorporated',
      'Capital: High to Low',
      'Capital: Low to High',
      'State: A to Z',
      'State: Z to A',
      'CIN: A to Z',
      'CIN: Z to A',
    ]);

    await user.selectOptions(sortSelect, 'capital_desc');
    expect(window.location.search).toContain('sort=capital_desc');

    await user.selectOptions(sortSelect, 'name_desc');
    expect(window.location.search).toContain('sort=name_desc');

    // Table header State button toggles ascending <-> descending
    const stateHeaderBtn = within(
      document.querySelector('thead') as HTMLElement,
    ).getByRole('button', { name: 'State' });
    await user.click(stateHeaderBtn);
    expect(window.location.search).toContain('sort=state_asc');
    await user.click(stateHeaderBtn);
    expect(window.location.search).toContain('sort=state_desc');
  });
});
