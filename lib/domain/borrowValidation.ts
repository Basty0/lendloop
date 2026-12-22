/**
 * Borrow-request validation (shared domain rules used by Convex mutations + tests).
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.+-Z]+)?$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function toDateOnly(value: string): string {
  return value.slice(0, 10);
}

export function isEndOnOrAfterStart(startDate: string, endDate: string): boolean {
  return toDateOnly(endDate) >= toDateOnly(startDate);
}

/**
 * Inclusive overlap: [aStart, aEnd] overlaps [bStart, bEnd]
 * when aStart <= bEnd && bStart <= aEnd.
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

export type BorrowValidation =
  | { ok: true; startDate: string; endDate: string }
  | { ok: false; reason: string };

export function validateBorrowRequest(input: {
  startDate: string;
  endDate: string;
  borrowerId: string;
  toolOwnerId: string;
}): BorrowValidation {
  if (input.borrowerId === input.toolOwnerId) {
    return { ok: false, reason: "You cannot borrow your own tool." };
  }
  if (!isValidIsoDate(input.startDate) || !isValidIsoDate(input.endDate)) {
    return {
      ok: false,
      reason: "Dates must be valid ISO date strings (YYYY-MM-DD).",
    };
  }
  if (!isEndOnOrAfterStart(input.startDate, input.endDate)) {
    return { ok: false, reason: "endDate must be on or after startDate." };
  }
  return {
    ok: true,
    startDate: toDateOnly(input.startDate),
    endDate: toDateOnly(input.endDate),
  };
}

export function hasApprovedOverlap(options: {
  startDate: string;
  endDate: string;
  existing: Array<{ id: string; status: string; startDate: string; endDate: string }>;
  excludeLoanId?: string;
}): boolean {
  return options.existing.some((loan) => {
    if (options.excludeLoanId && loan.id === options.excludeLoanId) {
      return false;
    }
    if (loan.status !== "approved") {
      return false;
    }
    return dateRangesOverlap(
      options.startDate,
      options.endDate,
      loan.startDate,
      loan.endDate,
    );
  });
}

export function overdueReminderIdempotencyKey(loanId: string, day: string): string {
  return `overdue-reminder:${loanId}:${toDateOnly(day)}`;
}

export function todayDateOnly(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function isLoanOverdue(
  endDate: string,
  status: string,
  nowMs: number = Date.now(),
): boolean {
  if (status !== "approved") {
    return false;
  }
  return toDateOnly(endDate) < todayDateOnly(nowMs);
}
