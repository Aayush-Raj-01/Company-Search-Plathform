import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebounce } from '../hooks/useDebounce.ts';

describe('useDebounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('delays value updates by 300ms and cancels superseded timers', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300, true),
      { initialProps: { value: '' } },
    );

    rerender({ value: 'm' });
    expect(result.current.debouncedValue).toBe('');
    expect(result.current.isPending).toBe(true);

    act(() => {
      vi.advanceTimersByTime(150);
    });
    rerender({ value: 'manthan' });
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current.debouncedValue).toBe('');
    expect(result.current.isPending).toBe(true);

    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current.debouncedValue).toBe('manthan');
    expect(result.current.isPending).toBe(false);
  });

  it('flushes immediately when cleared if immediateWhenEmpty is true', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300, true),
      { initialProps: { value: 'everline' } },
    );

    rerender({ value: '' });
    expect(result.current.debouncedValue).toBe('');
    expect(result.current.isPending).toBe(false);
  });

  it('cancels pending timers on unmount', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    const { rerender, unmount } = renderHook(
      ({ value }) => useDebounce(value, 300, true),
      { initialProps: { value: '' } },
    );

    rerender({ value: 'girnar' });
    unmount();
    expect(clearSpy).toHaveBeenCalled();
  });
});
