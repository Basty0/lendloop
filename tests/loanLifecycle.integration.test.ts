import { describe, expect, it } from "vitest";
import {
  assertLoanTransition,
  type LoanStatus,
} from "../lib/domain/loanStateMachine";
import {
  hasApprovedOverlap,
  validateBorrowRequest,
} from "../lib/domain/borrowValidation";
import { IdempotencyStore, notificationIdempotencyKey } from "../lib/domain/idempotency";
import { overdueReminderIdempotencyKey } from "../lib/domain/borrowValidation";
import { canPerform, type Actor } from "../lib/rbac-guards";
import {
  buildBodyPayload,
  signHmacSha256,
  verifySignedRequest,
} from "../lib/security/hmac";

/**
 * In-memory stand-in for Convex tables — exercises the full borrow lifecycle
 * without a live deployment (integration-style domain test).
 */
type Tool = { id: string; ownerId: string; name: string };
type Loan = {
  id: string;
  toolId: string;
  ownerId: string;
  borrowerId: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
};

class LoanBoard {
  tools: Tool[] = [];
  loans: Loan[] = [];
  events = new IdempotencyStore<{ message: string }>();
  private seq = 0;

  addTool(ownerId: string, name: string): Tool {
    const tool = { id: `tool_${++this.seq}`, ownerId, name };
    this.tools.push(tool);
    return tool;
  }

  requestBorrow(actor: Actor, toolId: string, startDate: string, endDate: string) {
    if (!canPerform(actor, "request_borrow")) {
      throw new Error("Forbidden");
    }
    const tool = this.tools.find((t) => t.id === toolId);
    if (!tool) throw new Error("Tool not found");

    const validated = validateBorrowRequest({
      startDate,
      endDate,
      borrowerId: actor.id,
      toolOwnerId: tool.ownerId,
    });
    if (!validated.ok) throw new Error(validated.reason);

    if (
      hasApprovedOverlap({
        startDate: validated.startDate,
        endDate: validated.endDate,
        existing: this.loans.map((l) => ({
          id: l.id,
          status: l.status,
          startDate: l.startDate,
          endDate: l.endDate,
        })),
      })
    ) {
      throw new Error("Requested dates overlap an approved loan for this tool.");
    }

    const loan: Loan = {
      id: `loan_${++this.seq}`,
      toolId: tool.id,
      ownerId: tool.ownerId,
      borrowerId: actor.id,
      startDate: validated.startDate,
      endDate: validated.endDate,
      status: "pending",
    };
    this.loans.push(loan);
    this.recordNotification(loan, "pending");
    return loan;
  }

  transition(
    actor: Actor,
    loanId: string,
    to: LoanStatus,
    action:
      | "cancel_own_pending"
      | "approve_incoming"
      | "decline_incoming"
      | "mark_returned",
  ) {
    const loan = this.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan not found");

    const allowed = canPerform(actor, action, {
      ownerId: loan.ownerId,
      borrowerId: loan.borrowerId,
    });
    if (!allowed) throw new Error("Forbidden");

    const actorKind =
      actor.id === loan.ownerId
        ? "owner"
        : actor.id === loan.borrowerId
          ? "borrower"
          : null;
    if (!actorKind) throw new Error("Forbidden");

    const check = assertLoanTransition(loan.status, to, actorKind);
    if (!check.ok) throw new Error(check.reason);

    if (to === "approved") {
      if (
        hasApprovedOverlap({
          startDate: loan.startDate,
          endDate: loan.endDate,
          existing: this.loans.map((l) => ({
            id: l.id,
            status: l.status,
            startDate: l.startDate,
            endDate: l.endDate,
          })),
          excludeLoanId: loan.id,
        })
      ) {
        throw new Error("Requested dates overlap an approved loan for this tool.");
      }
    }

    loan.status = to;
    this.recordNotification(loan, to);
    return loan;
  }

  private recordNotification(loan: Loan, status: string) {
    this.events.claim(notificationIdempotencyKey(loan.id, status, "dispatch"), () => ({
      message: `Request notification sent (${status})`,
    }));
  }
}

describe("loan lifecycle integration", () => {
  const lender: Actor = { id: "lender", role: "user" };
  const borrower: Actor = { id: "borrower", role: "user" };
  const stranger: Actor = { id: "stranger", role: "user" };
  const admin: Actor = { id: "admin", role: "admin" };

  it("runs pending → approved → returned with automation idempotency", () => {
    const board = new LoanBoard();
    const tool = board.addTool(lender.id, "Drill");

    const loan = board.requestBorrow(borrower, tool.id, "2026-06-01", "2026-06-05");
    expect(loan.status).toBe("pending");

    board.transition(lender, loan.id, "approved", "approve_incoming");
    expect(loan.status).toBe("approved");

    board.transition(lender, loan.id, "returned", "mark_returned");
    expect(loan.status).toBe("returned");
    expect(board.events.size()).toBe(3);

    // Retrying the same notification key must not create a duplicate.
    const retry = board.events.claim(
      notificationIdempotencyKey(loan.id, "returned", "dispatch"),
      () => ({ message: "duplicate" }),
    );
    expect(retry.created).toBe(false);
    expect(retry.value.message).toContain("returned");
  });

  it("supports decline and cancel paths", () => {
    const board = new LoanBoard();
    const tool = board.addTool(lender.id, "Lawn mower");

    const declined = board.requestBorrow(borrower, tool.id, "2026-07-01", "2026-07-02");
    board.transition(lender, declined.id, "declined", "decline_incoming");
    expect(declined.status).toBe("declined");
    expect(() =>
      board.transition(lender, declined.id, "approved", "approve_incoming"),
    ).toThrow(/Illegal loan transition/);

    const cancelled = board.requestBorrow(borrower, tool.id, "2026-08-01", "2026-08-02");
    board.transition(borrower, cancelled.id, "cancelled", "cancel_own_pending");
    expect(cancelled.status).toBe("cancelled");
  });

  it("enforces RBAC across borrower / lender / admin / stranger", () => {
    const board = new LoanBoard();
    const tool = board.addTool(lender.id, "Ladder");
    const loan = board.requestBorrow(borrower, tool.id, "2026-09-01", "2026-09-03");

    expect(() =>
      board.transition(stranger, loan.id, "approved", "approve_incoming"),
    ).toThrow(/Forbidden/);
    expect(() =>
      board.transition(borrower, loan.id, "approved", "approve_incoming"),
    ).toThrow(/Forbidden/);
    expect(() =>
      board.transition(lender, loan.id, "cancelled", "cancel_own_pending"),
    ).toThrow(/Forbidden/);

    // Admin can remove listings / view all loans, but not hijack loan transitions here.
    expect(canPerform(admin, "view_all_loans")).toBe(true);
    expect(canPerform(admin, "remove_any_listing")).toBe(true);
    expect(
      canPerform(admin, "approve_incoming", { ownerId: lender.id }),
    ).toBe(false);
  });

  it("blocks overlapping approved loans and self-borrow", () => {
    const board = new LoanBoard();
    const tool = board.addTool(lender.id, "Generator");

    expect(() =>
      board.requestBorrow(lender, tool.id, "2026-10-01", "2026-10-02"),
    ).toThrow(/own tool/);

    const first = board.requestBorrow(borrower, tool.id, "2026-10-01", "2026-10-10");
    board.transition(lender, first.id, "approved", "approve_incoming");

    expect(() =>
      board.requestBorrow(stranger, tool.id, "2026-10-05", "2026-10-06"),
    ).toThrow(/overlap/);
  });

  it("signs bidirectional HMAC write-backs for overdue reminders", async () => {
    const secret = "integration-secret";
    const loanId = "loan_42";
    const day = "2026-11-01";
    const body = {
      loanId,
      status: "sent",
      message: `Reminder sent for overdue loan ${loanId}`,
      idempotencyKey: overdueReminderIdempotencyKey(loanId, day),
      day,
    };
    const rawBody = JSON.stringify(body);
    const timestamp = Date.now().toString();
    const signature = await signHmacSha256(
      secret,
      buildBodyPayload(timestamp, rawBody),
    );

    const verified = await verifySignedRequest({
      secret,
      timestampHeader: timestamp,
      signatureHeader: signature,
      payload: buildBodyPayload(timestamp, rawBody),
    });
    expect(verified.ok).toBe(true);

    const store = new IdempotencyStore<{ day: string }>();
    const first = store.claim(body.idempotencyKey, () => ({ day }));
    const second = store.claim(body.idempotencyKey, () => ({ day: "other" }));
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(store.size()).toBe(1);
  });
});
