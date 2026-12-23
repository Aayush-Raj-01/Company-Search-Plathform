import { useEffect, useRef, useState } from 'react';

/**
 * Delays propagating changes to `value` by `delayMs`.
 * Pending timers are cancelled whenever `value` or `delayMs` changes and on unmount.
 * Passing `immediateWhenEmpty = true` clears immediately without waiting for the delay.
 */
export function useDebounce<T>(
  value: T,
  delayMs = 300,
  immediateWhenEmpty = false,
): { debouncedValue: T; isPending: boolean } {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isEmpty = typeof value === 'string' && value.length === 0;
  const shouldFlushImmediately = immediateWhenEmpty && isEmpty;

  useEffect(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (shouldFlushImmediately) {
      setDebouncedValue(value);
      return;
    }

    if (Object.is(value, debouncedValue)) {
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [value, delayMs, shouldFlushImmediately, debouncedValue]);

  const effectiveDebounced = shouldFlushImmediately ? value : debouncedValue;
  const isPending = !Object.is(value, effectiveDebounced);

  return { debouncedValue: effectiveDebounced, isPending };
}
