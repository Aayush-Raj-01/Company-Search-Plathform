import { ChevronDown, Search, X } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { gsap, MOTION, prefersReducedMotion } from '../lib/motion.ts';
import type { FilterOption } from '../types/company.ts';

interface MultiSelectFilterProps {
  label: string;
  options: FilterOption[];
  selected: string[];
  searchable?: boolean;
  disabled?: boolean;
  onToggle: (value: string) => void;
  onSelectAll: (values: string[]) => void;
  onClear: () => void;
}

export function MultiSelectFilter({
  label,
  options,
  selected,
  searchable = false,
  disabled = false,
  onToggle,
  onSelectAll,
  onClear,
}: MultiSelectFilterProps) {
  const panelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const exitTweenRef = useRef<gsap.core.Tween | null>(null);

  const visibleOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, searchable, searchTerm]);

  const closePanel = useCallback((returnFocus = false) => {
    setIsOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  // Animate panel open/close (keeping mounted during exit tween)
  useEffect(() => {
    exitTweenRef.current?.kill();

    if (isOpen) {
      setMounted(true);
      return;
    }

    if (!mounted) return;
    const panel = panelRef.current;
    if (!panel || prefersReducedMotion()) {
      setMounted(false);
      setSearchTerm('');
      return;
    }

    exitTweenRef.current = gsap.to(panel, {
      opacity: 0,
      y: -6,
      scale: 0.97,
      duration: MOTION.fast,
      ease: MOTION.easeIn,
      onComplete: () => {
        setMounted(false);
        setSearchTerm('');
      },
    });

    return () => {
      exitTweenRef.current?.kill();
    };
  }, [isOpen, mounted]);

  useEffect(() => {
    if (!mounted || !isOpen) return;
    const panel = panelRef.current;
    if (!panel) return;

    if (searchable) {
      searchInputRef.current?.focus();
    }

    if (!prefersReducedMotion()) {
      gsap.killTweensOf(panel);
      gsap.fromTo(
        panel,
        { opacity: 0, y: -6, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.2,
          ease: MOTION.easeOut,
          clearProps: 'transform,opacity',
        },
      );

      const items = panel.querySelectorAll<HTMLElement>('[data-option-row]');
      if (items.length > 0) {
        gsap.killTweensOf(items);
        gsap.fromTo(
          items,
          { opacity: 0, y: 4 },
          {
            opacity: 1,
            y: 0,
            duration: 0.16,
            ease: MOTION.easeOut,
            stagger: Math.min(0.016, 0.14 / items.length),
            clearProps: 'transform,opacity',
          },
        );
      }
    }

    const onPointerDown = (e: MouseEvent) => {
      if (
        rootRef.current &&
        e.target instanceof Node &&
        !rootRef.current.contains(e.target)
      ) {
        closePanel(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePanel(true);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [mounted, isOpen, searchable, closePanel]);

  const handleSelectAllVisible = () => {
    const next = new Set(selected);
    for (const opt of visibleOptions) next.add(opt.value);
    onSelectAll([...next]);
  };

  const count = selected.length;
  const triggerText =
    count === 0 ? `${label}: All` : count === 1 ? `${label}: ${selected[0]}` : `${label}`;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        aria-controls={mounted ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`interactive-press inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border px-3 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-60 ${
          count > 0 || isOpen
            ? 'border-[var(--color-brand)] bg-[var(--color-surface)] text-[var(--color-text)]'
            : 'border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-muted)] hover:text-[var(--color-text)]'
        }`}
      >
        <span className="max-w-[160px] truncate">{triggerText}</span>
        {count > 1 && (
          <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--color-brand)] px-1 text-[11px] font-semibold tabular-nums text-[var(--color-brand-contrast)]">
            {count}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)] transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {mounted && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label={`Filter by ${label}`}
          className="absolute left-0 top-[calc(100%+6px)] z-40 w-[276px] origin-top-left rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-2.5 shadow-[var(--shadow-popover)]"
        >
          {searchable && (
            <div className="relative mb-2">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Find ${label.toLowerCase()}...`}
                aria-label={`Find ${label.toLowerCase()} options`}
                className="h-8 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-inset)] pl-8 pr-7 text-[13px] text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:border-[var(--color-brand)] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear filter search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className="mb-1.5 flex items-center justify-between border-b border-[var(--color-border-subtle)] px-1 pb-1.5 text-[12px]">
            <button
              type="button"
              onClick={handleSelectAllVisible}
              disabled={visibleOptions.length === 0}
              className="font-medium text-[var(--color-text)] hover:underline disabled:opacity-40"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={onClear}
              disabled={count === 0}
              className="font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:underline disabled:opacity-40"
            >
              Clear
            </button>
          </div>

          <div className="max-h-[360px] space-y-0.5 overflow-y-auto pr-0.5">
            {visibleOptions.length === 0 ? (
              <p className="px-2 py-3 text-center text-[12.5px] text-[var(--color-text-muted)]">
                No {label.toLowerCase()} matches “{searchTerm.trim()}”.
              </p>
            ) : (
              visibleOptions.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    data-option-row
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[13px] transition-colors ${
                      checked
                        ? 'bg-[var(--color-brand-soft)]/60 text-[var(--color-text)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggle(opt.value)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border-strong)] accent-[var(--color-brand)]"
                      />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    <span
                      className={`shrink-0 text-[12px] tabular-nums ${
                        opt.count === 0
                          ? 'text-[var(--color-text-subtle)] opacity-60'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
