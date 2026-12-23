const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MISSING_VALUE_LABEL = '—';

/**
 * Formats a YYYY-MM-DD date string as "4 Oct 1991" without creating a Date
 * object, avoiding UTC/local timezone shifts.
 */
export function formatIncorporatedDate(iso: string): string {
  const trimmed = iso.trim();
  if (!trimmed) return MISSING_VALUE_LABEL;

  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return trimmed;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return trimmed;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return trimmed;
  }

  return `${day} ${MONTH_ABBR[month - 1]} ${year}`;
}

/**
 * Formats a rupee integer using Indian digit grouping (e.g. 47400000 -> "₹4,74,00,000").
 */
export function formatPaidUpCapital(
  value: number | null,
  rawFallback = '',
): string {
  if (value === null || !Number.isFinite(value)) {
    const trimmed = rawFallback.trim();
    return trimmed ? trimmed : MISSING_VALUE_LABEL;
  }

  const isNegative = value < 0;
  const digits = Math.trunc(Math.abs(value)).toString();

  if (digits.length <= 3) {
    return `${isNegative ? '-' : ''}₹${digits}`;
  }

  const lastThree = digits.slice(-3);
  const leading = digits.slice(0, -3);
  const groupedLeading = leading.replace(/\B(?=(\d{2})+(?!\d))/g, ',');

  return `${isNegative ? '-' : ''}₹${groupedLeading},${lastThree}`;
}

export function displayOrDash(value: string): string {
  const trimmed = value.trim();
  return trimmed ? trimmed : MISSING_VALUE_LABEL;
}
