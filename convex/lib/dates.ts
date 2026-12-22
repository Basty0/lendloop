/** ISO date string YYYY-MM-DD (or full ISO datetime). */
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.+-Z]+)?$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

/** Normalize to YYYY-MM-DD for range comparisons. */
export function toDateOnly(value: string): string {
  return value.slice(0, 10);
}

export function isEndOnOrAfterStart(startDate: string, endDate: string): boolean {
  return toDateOnly(endDate) >= toDateOnly(startDate);
}

/**
 * Inclusive date-range overlap:
 * [aStart, aEnd] overlaps [bStart, bEnd] when aStart <= bEnd && bStart <= aEnd.
 */
export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  const as = toDateOnly(aStart);
  const ae = toDateOnly(aEnd);
  const bs = toDateOnly(bStart);
  const be = toDateOnly(bEnd);
  return as <= be && bs <= ae;
}

export function validateBorrowDateRange(
  startDate: string,
  endDate: string,
): { ok: true } | { ok: false; reason: string } {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return { ok: false, reason: "Dates must be valid ISO date strings (YYYY-MM-DD)." };
  }
  if (!isEndOnOrAfterStart(startDate, endDate)) {
    return { ok: false, reason: "endDate must be on or after startDate." };
  }
  return { ok: true };
}

/** Build a daily overdue-reminder idempotency key. */
export function overdueReminderIdempotencyKey(loanId: string, day: string): string {
  return `overdue-reminder:${loanId}:${toDateOnly(day)}`;
}

export function todayDateOnly(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function isLoanOverdue(endDate: string, status: string, nowMs: number = Date.now()): boolean {
  if (status !== "approved") {
    return false;
  }
  return toDateOnly(endDate) < todayDateOnly(nowMs);
}
