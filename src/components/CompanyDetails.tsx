import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DisplayItem } from '../hooks/useCompanySearch.ts';
import {
  displayOrDash,
  formatIncorporatedDate,
  formatPaidUpCapital,
} from '../lib/formatters.ts';
import { gsap, MOTION, prefersReducedMotion } from '../lib/motion.ts';
import { CopyButton } from './CopyButton.tsx';
import { StatusBadge } from './StatusBadge.tsx';

interface CompanyDetailsProps {
  item: DisplayItem | null;
  onClose: () => void;
}

export function CompanyDetails({ item, onClose }: CompanyDetailsProps) {
  const [renderedItem, setRenderedItem] = useState<DisplayItem | null>(item);
  const panelRef = useRef<HTMLElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const exitTimelineRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    exitTimelineRef.current?.kill();

    if (item) {
      setRenderedItem(item);
      return;
    }

    if (!renderedItem) return;

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop || prefersReducedMotion()) {
      setRenderedItem(null);
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setRenderedItem(null);
      },
    });
    tl.to(panel, { x: 40, opacity: 0, duration: 0.18, ease: MOTION.easeIn }, 0);
    tl.to(backdrop, { opacity: 0, duration: 0.16, ease: MOTION.easeIn }, 0);
    exitTimelineRef.current = tl;

    return () => {
      tl.kill();
    };
  }, [item, renderedItem]);

  useEffect(() => {
    if (!renderedItem || !item) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (panel && backdrop && !prefersReducedMotion()) {
      gsap.fromTo(
        backdrop,
        { opacity: 0 },
        { opacity: 1, duration: 0.2, ease: MOTION.easeOut },
      );
      gsap.fromTo(
        panel,
        { x: 40, opacity: 0.85 },
        { x: 0, opacity: 1, duration: 0.24, ease: MOTION.easeOut, clearProps: 'transform' },
      );
      const fields = panel.querySelectorAll<HTMLElement>('[data-detail-field]');
      if (fields.length > 0) {
        gsap.fromTo(
          fields,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: 0.2,
            ease: MOTION.easeOut,
            stagger: 0.025,
            delay: 0.05,
            clearProps: 'transform',
          },
        );
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [renderedItem, item]);

  if (!renderedItem) return null;

  const { company, match } = renderedItem;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        ref={backdropRef}
        className="fixed inset-0 bg-[var(--color-overlay)]"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="company-details-title"
        className="relative z-10 flex h-full w-full flex-col bg-[var(--color-surface-elevated)] shadow-[var(--shadow-drawer)] sm:max-w-[480px] sm:border-l sm:border-[var(--color-border)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="min-w-0 space-y-2">
            {match && (
              <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-brand-soft-border)] bg-[var(--color-brand-soft)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--color-brand-soft-text)]">
                {match.label}
              </span>
            )}
            <h2
              id="company-details-title"
              className="break-words text-[18px] font-semibold leading-[1.3] text-[var(--color-text)]"
            >
              {displayOrDash(company.name)}
            </h2>
            <div>
              <StatusBadge status={company.status} />
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close company details"
            className="interactive-press inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)] sm:min-h-[36px] sm:min-w-[36px]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {match?.matchedField === 'oldName' && company.oldName && (
            <div
              data-detail-field
              className="mb-5 rounded-[var(--radius-md)] border border-[var(--color-brand-soft-border)] bg-[var(--color-brand-soft)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--color-brand-soft-text)]"
            >
              This company matched via its previous registered name:{' '}
              <span className="font-semibold">{company.oldName}</span>
            </div>
          )}

          <dl className="divide-y divide-[var(--color-border-subtle)] border-y border-[var(--color-border-subtle)]">
            <div data-detail-field className="py-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                Company Identification Number (CIN)
              </dt>
              <dd className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="cin-code break-all text-[14.5px] font-semibold text-[var(--color-text)]">
                  {displayOrDash(company.companyNumber)}
                </span>
                <CopyButton value={company.companyNumber} />
              </dd>
            </div>

            <div data-detail-field className="py-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                Current Registered Name
              </dt>
              <dd className="mt-1 break-words text-[14.5px] font-medium text-[var(--color-text)]">
                {displayOrDash(company.name)}
              </dd>
            </div>

            <div data-detail-field className="py-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                Previous / Former Name
              </dt>
              <dd className="mt-1 break-words text-[14px] text-[var(--color-text-secondary)]">
                {company.oldName.trim() ? (
                  company.oldName
                ) : (
                  <span className="text-[var(--color-text-muted)]">
                    None recorded
                  </span>
                )}
              </dd>
            </div>

            <div
              data-detail-field
              className="grid grid-cols-1 gap-3.5 py-3.5 sm:grid-cols-2"
            >
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                  State
                </dt>
                <dd className="mt-1 text-[14px] font-medium text-[var(--color-text)]">
                  {displayOrDash(company.state)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                  Company Status
                </dt>
                <dd className="mt-1.5">
                  <StatusBadge status={company.status} />
                </dd>
              </div>
            </div>

            <div
              data-detail-field
              className="grid grid-cols-1 gap-3.5 py-3.5 sm:grid-cols-2"
            >
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                  Date of Incorporation
                </dt>
                <dd className="mt-1 text-[14px] font-medium tabular-nums text-[var(--color-text)]">
                  {formatIncorporatedDate(company.incorporated)}
                </dd>
                {company.incorporated.trim() && (
                  <dd className="mt-0.5 text-[11.5px] tabular-nums text-[var(--color-text-muted)]">
                    ISO: {company.incorporated}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.045em] text-[var(--color-text-muted)]">
                  Paid-up Capital (INR)
                </dt>
                <dd className="mt-1 text-[14px] font-semibold tabular-nums text-[var(--color-text)]">
                  {formatPaidUpCapital(
                    company.paidUpCapitalInr,
                    company.rawPaidUpCapitalInr,
                  )}
                </dd>
              </div>
            </div>
          </dl>

          {company.hasMissingFields && (
            <p
              data-detail-field
              className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3 py-2 text-[12.5px] text-[var(--color-warning-text)]"
            >
              Some fields were blank or invalid in the source CSV and are shown as — without invented values.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="interactive-press inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-[13px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] sm:min-h-[34px]"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
