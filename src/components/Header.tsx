import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '../types/company.ts';

interface HeaderProps {
  themePreference: ThemePreference;
  onThemeChange: (pref: ThemePreference) => void;
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function Header({ themePreference, onThemeChange }: HeaderProps) {
  return (
    <header className="gsap-enter border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex min-h-[var(--header-height)] max-w-[var(--container-max)] items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <a
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-[var(--radius-sm)] focus-visible:outline-offset-4"
            aria-label="COMPFIL Company Search home"
          >
            <img
              src="/brand/compfil-mark.png"
              alt=""
              width={29}
              height={26}
              className="brand-logo-mark h-[23px] w-auto shrink-0 sm:h-[25px]"
              aria-hidden="true"
            />
            <span className="text-[15.5px] font-bold leading-none tracking-[0.07em] text-[var(--color-text)] sm:text-[16px]">
              COMPFIL
            </span>
          </a>
          <span
            className="hidden h-4 w-px shrink-0 bg-[var(--color-border-strong)] sm:inline-block"
            aria-hidden="true"
          />
          <span className="hidden truncate text-[13.5px] font-medium text-[var(--color-text-secondary)] sm:inline sm:text-[14px]">
            Company Search
          </span>
        </div>

        <div
          role="group"
          aria-label="Color theme"
          className="inline-flex shrink-0 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-0.5"
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = themePreference === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                aria-label={`${opt.label} theme`}
                title={`${opt.label} theme`}
                onClick={() => onThemeChange(opt.value)}
                className={`interactive-press inline-flex min-h-[34px] min-w-[34px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-2 text-[12px] font-medium sm:min-h-[30px] sm:min-w-0 sm:px-2.5 ${
                  active
                    ? 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-input)]'
                    : 'border border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
