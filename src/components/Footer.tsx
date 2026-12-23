interface FooterProps {
  totalRecords: number;
  stateCount: number;
  statusCount: number;
}

export function Footer({ totalRecords, stateCount, statusCount }: FooterProps) {
  return (
    <footer className="mt-10 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex max-w-[var(--container-max)] flex-col gap-3 px-4 py-5 text-[12.5px] text-[var(--color-text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2.5">
          <img
            src="/brand/compfil-mark.png"
            alt=""
            width={20}
            height={18}
            className="brand-logo-mark h-[16px] w-auto shrink-0 opacity-90"
            aria-hidden="true"
          />
          <span className="font-semibold tracking-[0.06em] text-[var(--color-text)]">
            COMPFIL
          </span>
          <span className="text-[var(--color-border-strong)]" aria-hidden="true">
            |
          </span>
          <span>
            Ranked deterministically: exact CIN, exact name, former name, partial, then typo-tolerant matches.
          </span>
        </div>

        <div className="shrink-0 tabular-nums text-[12px] text-[var(--color-text-muted)]">
          {totalRecords > 0
            ? `${totalRecords} companies · ${stateCount} states · ${statusCount} statuses`
            : 'Local browser search · 300 ms debounce'}
        </div>
      </div>
    </footer>
  );
}
