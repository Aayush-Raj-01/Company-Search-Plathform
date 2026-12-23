import { describe, expect, it } from 'vitest';
import {
  formatIncorporatedDate,
  formatPaidUpCapital,
  MISSING_VALUE_LABEL,
} from '../lib/formatters.ts';

describe('formatters', () => {
  it('formats YYYY-MM-DD dates without timezone shifts', () => {
    expect(formatIncorporatedDate('1991-10-04')).toBe('4 Oct 1991');
    expect(formatIncorporatedDate('2020-01-01')).toBe('1 Jan 2020');
    expect(formatIncorporatedDate('2020-12-31')).toBe('31 Dec 2020');
    expect(formatIncorporatedDate('2020-02-29')).toBe('29 Feb 2020');
  });

  it('handles empty or invalid dates gracefully', () => {
    expect(formatIncorporatedDate('')).toBe(MISSING_VALUE_LABEL);
    expect(formatIncorporatedDate('   ')).toBe(MISSING_VALUE_LABEL);
    expect(formatIncorporatedDate('2021-02-29')).toBe('2021-02-29');
    expect(formatIncorporatedDate('04/10/1991')).toBe('04/10/1991');
  });

  it('formats paid-up capital in Indian rupee grouping', () => {
    expect(formatPaidUpCapital(47400000)).toBe('₹4,74,00,000');
    expect(formatPaidUpCapital(200000)).toBe('₹2,00,000');
    expect(formatPaidUpCapital(49900000)).toBe('₹4,99,00,000');
    expect(formatPaidUpCapital(1250)).toBe('₹1,250');
    expect(formatPaidUpCapital(950)).toBe('₹950');
    expect(formatPaidUpCapital(0)).toBe('₹0');
  });

  it('handles missing or non-numeric paid-up capital', () => {
    expect(formatPaidUpCapital(null)).toBe(MISSING_VALUE_LABEL);
    expect(formatPaidUpCapital(null, 'not-a-number')).toBe('not-a-number');
  });
});
