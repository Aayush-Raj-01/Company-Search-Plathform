import type { ViewMode } from '../types/company.ts';

interface LoadingStateProps {
  viewMode: ViewMode;
}

export function LoadingState({ viewMode }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading company dataset"
      className="space-y-4"
    >
      {/* Branded compact loader */}
      <div className="flex items-center gap-2.5 py-1">
        <img
          src="/brand/compfil-mark.png"
          alt=""
          width={22}
          height={20}
          className="brand-logo-mark loader-mark-pulse h-[18px] w-auto shrink-0"
          aria-hidden="true"
        />
        <span className="text-[13.5px] font-medium text-[var(--color-text-secondary)]">
          Loading company records…
        </span>
      </div>

      {viewMode === 'line' ? (
        <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
          <div className="grid grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_minmax(0,0.7fr)] gap-3 rounded-full bg-[var(--color-surface-subtle)] px-4 py-2.5">
            {['w-20', 'w-24', 'w-20', 'w-12', 'w-16', 'w-14'].map((w, idx) => (
              <div key={idx} className={`skeleton-shimmer h-3 ${w} rounded`} />
            ))}
          </div>
          <div className="h-1.5" />
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_minmax(0,0.7fr)] items-center gap-3 border-b border-[var(--color-border-subtle)] px-4 py-3 last:border-b-0"
            >
              <div className="space-y-1.5">
                <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                <div className="skeleton-shimmer h-3 w-1/3 rounded" />
              </div>
              <div className="skeleton-shimmer h-4 w-36 rounded" />
              <div className="skeleton-shimmer h-4 w-20 rounded" />
              <div className="skeleton-shimmer h-4 w-20 rounded" />
              <div className="skeleton-shimmer ml-auto h-4 w-20 rounded" />
              <div className="skeleton-shimmer h-5 w-20 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="skeleton-shimmer h-5 w-20 rounded" />
                <div className="skeleton-shimmer h-4 w-24 rounded" />
              </div>
              <div className="skeleton-shimmer h-4 w-4/5 rounded" />
              <div className="grid grid-cols-2 gap-2">
                <div className="skeleton-shimmer h-12 rounded-[var(--radius-md)]" />
                <div className="skeleton-shimmer h-12 rounded-[var(--radius-md)]" />
              </div>
              <div className="skeleton-shimmer h-4 w-2/3 rounded" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
