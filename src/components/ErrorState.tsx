import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-lg)] border border-[var(--color-danger-border)] bg-[var(--color-surface)] p-6 sm:p-8"
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]"
          aria-hidden="true"
        >
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="space-y-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
              Unable to load company records
            </h2>
            <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-[var(--color-text-muted)]">
              {message}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="interactive-press inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-brand)] px-4 py-2 text-[13.5px] font-medium text-[var(--color-brand-contrast)] hover:bg-[var(--color-brand-hover)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    </div>
  );
}
