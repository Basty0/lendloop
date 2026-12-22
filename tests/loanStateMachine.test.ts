import { describe, expect, it } from "vitest";
import {
  assertLoanTransition,
  canTransitionStatus,
  isTerminalStatus,
  LOAN_STATUSES,
  LOAN_TRANSITIONS,
  resolveLoanActorKind,
} from "../lib/domain/loanStateMachine";
import {
  hasApprovedOverlap,
  validateBorrowRequest,
} from "../lib/domain/borrowValidation";

describe("loan lifecycle state machine", () => {
  it("defines a complete transition map for every status", () => {
    for (const status of LOAN_STATUSES) {
      expect(LOAN_TRANSITIONS[status]).toBeDefined();
    }
  });

  it("marks declined/returned/cancelled as terminal", () => {
    expect(isTerminalStatus("declined")).toBe(true);
    expect(isTerminalStatus("returned")).toBe(true);
    expect(isTerminalStatus("cancelled")).toBe(true);
    expect(isTerminalStatus("pending")).toBe(false);
    expect(isTerminalStatus("approved")).toBe(false);
  });

  it("allows the happy path pending → approved → returned", () => {
    expect(canTransitionStatus("pending", "approved")).toBe(true);
    expect(canTransitionStatus("approved", "returned")).toBe(true);
    expect(assertLoanTransition("pending", "approved", "owner")).toEqual({ ok: true });
    expect(assertLoanTransition("approved", "returned", "owner")).toEqual({ ok: true });
  });

  it("allows owner decline and borrower cancel from pending", () => {
    expect(assertLoanTransition("pending", "declined", "owner").ok).toBe(true);
    expect(assertLoanTransition("pending", "cancelled", "borrower").ok).toBe(true);
  });

  it("rejects illegal edges and wrong actors", () => {
    expect(assertLoanTransition("pending", "returned", "owner").ok).toBe(false);
    expect(assertLoanTransition("returned", "approved", "owner").ok).toBe(false);
    expect(assertLoanTransition("pending", "approved", "borrower").ok).toBe(false);
    expect(assertLoanTransition("pending", "cancelled", "owner").ok).toBe(false);
    expect(assertLoanTransition("approved", "returned", "borrower").ok).toBe(false);
    expect(assertLoanTransition("declined", "approved", "owner").ok).toBe(false);
  });

  it("resolves actor kind with owner precedence", () => {
    expect(resolveLoanActorKind({ isBorrower: true, isOwner: true })).toBe("owner");
    expect(resolveLoanActorKind({ isBorrower: true, isOwner: false })).toBe("borrower");
    expect(resolveLoanActorKind({ isBorrower: false, isOwner: false })).toBeNull();
  });
});

describe("borrow request edge cases", () => {
  it("rejects borrowing own tool", () => {
    const result = validateBorrowRequest({
      startDate: "2026-05-01",
      endDate: "2026-05-03",
      borrowerId: "u1",
      toolOwnerId: "u1",
    });
    expect(result.ok).toBe(false);
  });

  it("normalizes valid ranges", () => {
    const result = validateBorrowRequest({
      startDate: "2026-05-01T00:00:00.000Z",
      endDate: "2026-05-03",
      borrowerId: "borrower",
      toolOwnerId: "owner",
    });
    expect(result).toEqual({
      ok: true,
      startDate: "2026-05-01",
      endDate: "2026-05-03",
    });
  });

  it("detects overlap only against approved loans", () => {
    const existing = [
      {
        id: "l1",
        status: "pending",
        startDate: "2026-05-01",
        endDate: "2026-05-10",
      },
      {
        id: "l2",
        status: "approved",
        startDate: "2026-05-01",
        endDate: "2026-05-10",
      },
    ];

    expect(
      hasApprovedOverlap({
        startDate: "2026-05-05",
        endDate: "2026-05-06",
        existing,
      }),
    ).toBe(true);

    expect(
      hasApprovedOverlap({
        startDate: "2026-05-05",
        endDate: "2026-05-06",
        existing,
        excludeLoanId: "l2",
      }),
    ).toBe(false);

    expect(
      hasApprovedOverlap({
        startDate: "2026-05-11",
        endDate: "2026-05-12",
        existing,
      }),
    ).toBe(false);
  });
});
