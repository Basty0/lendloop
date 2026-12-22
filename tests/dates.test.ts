import { describe, expect, it } from "vitest";
import {
  dateRangesOverlap,
  isEndOnOrAfterStart,
  isLoanOverdue,
  isValidIsoDate,
  overdueReminderIdempotencyKey,
} from "../lib/domain/borrowValidation";
import { validateBorrowDateRange } from "../convex/lib/dates";

describe("date-range validation and overlap", () => {
  it("validates ISO dates", () => {
    expect(isValidIsoDate("2026-04-01")).toBe(true);
    expect(isValidIsoDate("2026-04-01T12:00:00.000Z")).toBe(true);
    expect(isValidIsoDate("04/01/2026")).toBe(false);
    expect(isValidIsoDate("not-a-date")).toBe(false);
  });

  it("requires endDate >= startDate", () => {
    expect(isEndOnOrAfterStart("2026-04-01", "2026-04-01")).toBe(true);
    expect(isEndOnOrAfterStart("2026-04-01", "2026-04-10")).toBe(true);
    expect(isEndOnOrAfterStart("2026-04-10", "2026-04-01")).toBe(false);

    expect(validateBorrowDateRange("2026-04-10", "2026-04-01").ok).toBe(false);
    expect(validateBorrowDateRange("bad", "2026-04-01").ok).toBe(false);
    expect(validateBorrowDateRange("2026-04-01", "2026-04-05")).toEqual({ ok: true });
  });

  it("detects inclusive range overlaps", () => {
    expect(dateRangesOverlap("2026-04-01", "2026-04-05", "2026-04-05", "2026-04-10")).toBe(
      true,
    );
    expect(dateRangesOverlap("2026-04-01", "2026-04-05", "2026-04-06", "2026-04-10")).toBe(
      false,
    );
    expect(dateRangesOverlap("2026-04-01", "2026-04-10", "2026-04-03", "2026-04-04")).toBe(
      true,
    );
  });

  it("flags overdue approved loans", () => {
    const now = Date.parse("2026-04-10T12:00:00.000Z");
    expect(isLoanOverdue("2026-04-09", "approved", now)).toBe(true);
    expect(isLoanOverdue("2026-04-10", "approved", now)).toBe(false);
    expect(isLoanOverdue("2026-04-01", "pending", now)).toBe(false);
  });

  it("builds overdue reminder idempotency keys", () => {
    expect(overdueReminderIdempotencyKey("loan123", "2026-04-10")).toBe(
      "overdue-reminder:loan123:2026-04-10",
    );
  });
});
