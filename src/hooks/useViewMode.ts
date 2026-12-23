import { useCallback, useState } from 'react';
import type { ViewMode } from '../types/company.ts';
import { useMediaQuery } from './useMediaQuery.ts';

const VIEW_STORAGE_KEY = 'compfil-view';

function readStoredView(): ViewMode {
  if (typeof window === 'undefined') return 'line';
  try {
    const raw = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (raw === 'line' || raw === 'card') return raw;
  } catch {
    // ignore storage errors
  }
  return 'line';
}

export function useViewMode(): {
  preferredView: ViewMode;
  activeView: ViewMode;
  canSwitchView: boolean;
  setViewMode: (next: ViewMode) => void;
} {
  const canSwitchView = useMediaQuery('(min-width: 1024px)', true);
  const [preferredView, setPreferredView] = useState<ViewMode>(() =>
    readStoredView(),
  );

  const setViewMode = useCallback((next: ViewMode) => {
    setPreferredView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const activeView: ViewMode = canSwitchView ? preferredView : 'card';

  return { preferredView, activeView, canSwitchView, setViewMode };
}
