import { Search, X } from 'lucide-react';
import { forwardRef, useMemo } from 'react';
import { MAX_QUERY_LENGTH } from '../lib/normalization.ts';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  onSubmit: () => void;
  onArrowDown: () => void;
  isDebouncing: boolean;
  disabled?: boolean;
}

export const SearchBar = forwardRef<HTMLInputElement, SearchBarProps>(
  function SearchBar(
    {
      value,
      onChange,
      onClear,
      onSubmit,
      onArrowDown,
      isDebouncing,
      disabled = false,
    },
    ref,
  ) {
    const isTooLong = value.length > MAX_QUERY_LENGTH;
    const showCounter = value.length >= 180;
    const isMac = useMemo(() => {
      if (typeof navigator === 'undefined') return false;
      return /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        onArrowDown();
      }
    };

    const handleClear = () => {
      onClear();
      if (ref && typeof ref !== 'function') {
        ref.current?.focus();
      }
    };

    return (
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="w-full"
      >
        <label htmlFor="company-search-input" className="sr-only">
          Search companies by name, previous name, or company number
        </label>

        <div
          className={`flex min-h-[46px] sm:min-h-[48px] items-center gap-2 rounded-[var(--radius-lg)] border bg-[var(--color-input-bg)] pl-3.5 pr-2 shadow-[var(--shadow-input)] transition-colors ${
            isTooLong
              ? 'border-[var(--color-danger-text)] focus-within:ring-2 focus-within:ring-[rgba(138,36,50,0.18)]'
              : 'border-[var(--color-border-strong)] focus-within:border-[var(--color-brand)] focus-within:ring-2 focus-within:ring-[var(--color-brand-ring)]'
          }`}
        >
          <Search
            className="h-[18px] w-[18px] shrink-0 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />

          <input
            ref={ref}
            id="company-search-input"
            type="text"
            inputMode="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Company name, former name or company number..."
            aria-invalid={isTooLong || undefined}
            aria-describedby={
              isTooLong || showCounter ? 'search-input-feedback' : undefined
            }
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />

          {isDebouncing && value.trim().length > 0 && !isTooLong && (
            <span
              className="hidden shrink-0 text-[12px] font-medium text-[var(--color-text-muted)] sm:inline"
              aria-hidden="true"
            >
              Searching…
            </span>
          )}

          {value.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search query"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)] sm:min-h-[34px] sm:min-w-[34px]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {value.length === 0 && (
            <kbd
              className="hidden shrink-0 items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)] sm:inline-flex"
              aria-hidden="true"
            >
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          )}
        </div>

        {(isTooLong || showCounter) && (
          <div
            id="search-input-feedback"
            className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
          >
            <span
              className={
                isTooLong
                  ? 'font-medium text-[var(--color-danger-text)]'
                  : 'text-[var(--color-text-muted)]'
              }
            >
              {isTooLong
                ? 'That search is unusually long. Enter just the company name or company number.'
                : 'Keep queries concise for faster, clearer matching.'}
            </span>
            <span
              className={`tabular-nums font-medium ${
                isTooLong
                  ? 'text-[var(--color-danger-text)]'
                  : 'text-[var(--color-text-muted)]'
              }`}
            >
              {value.length} / {MAX_QUERY_LENGTH}
            </span>
          </div>
        )}
      </form>
    );
  },
);
