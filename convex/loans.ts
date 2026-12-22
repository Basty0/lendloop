import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { validateBorrowDateRange } from "./lib/dates";
import { assertNoApprovedOverlap } from "./lib/loanHelpers";
import {
  assertLoanTransition,
  type LoanStatus,
} from "./lib/loanStateMachine";
import {
  canActOnIncomingLoan,
  canActOnOwnRequest,
  requireUser,
} from "./lib/rbac";

/**
 * Apply a guarded status transition, schedule n8n notification, and return the loan id.
 * All ownership checks must already have passed before calling this helper.
 */
async function transitionLoan(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  to: LoanStatus,
  actorKind: "borrower" | "owner",
) {
  const from = loan.status as LoanStatus;
  const check = assertLoanTransition(from, to, actorKind);
  if (!check.ok) {
    throw new Error(check.reason);
  }

  if (to === "approved") {
    await assertNoApprovedOverlap(
      ctx,
      loan.toolId,
      loan.startDate,
      loan.endDate,
      loan._id,
    );
  }

  await ctx.db.patch(loan._id, {
    status: to,
    updatedAt: Date.now(),
  });

  await ctx.scheduler.runAfter(0, internal.automation.notifyLoanStatusChange, {
    loanId: loan._id,
    previousStatus: from,
    newStatus: to,
  });

  return loan._id;
}

export const createRequest = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const borrower = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }
    if (tool.ownerId === borrower._id) {
      throw new Error("You cannot borrow your own tool.");
    }

    const dateCheck = validateBorrowDateRange(args.startDate, args.endDate);
    if (!dateCheck.ok) {
      throw new Error(dateCheck.reason);
    }

    await assertNoApprovedOverlap(ctx, args.toolId, args.startDate, args.endDate);

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: args.toolId,
      ownerId: tool.ownerId,
      borrowerId: borrower._id,
      startDate: args.startDate.slice(0, 10),
      endDate: args.endDate.slice(0, 10),
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    // Creating a loan is not a status transition — notify "pending" explicitly.
    await ctx.scheduler.runAfter(0, internal.automation.notifyLoanStatusChange, {
      loanId,
      previousStatus: null,
      newStatus: "pending",
    });

    return loanId;
  },
});

export const cancelMine = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found.");
    }
    if (!canActOnOwnRequest(user, loan)) {
      throw new Error("You can only cancel your own requests.");
    }
    return await transitionLoan(ctx, loan, "cancelled", "borrower");
  },
});

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found.");
    }
    if (!canActOnIncomingLoan(user, loan) || loan.ownerId !== user._id) {
      throw new Error("You can only approve requests on your own tools.");
    }
    return await transitionLoan(ctx, loan, "approved", "owner");
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found.");
    }
    if (loan.ownerId !== user._id) {
      throw new Error("You can only decline requests on your own tools.");
    }
    return await transitionLoan(ctx, loan, "declined", "owner");
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found.");
    }
    if (loan.ownerId !== user._id) {
      throw new Error("You can only mark returned on your own tools.");
    }
    return await transitionLoan(ctx, loan, "returned", "owner");
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .collect();

    return await enrichLoans(ctx, loans);
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    return await enrichLoans(ctx, loans);
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    if (user.role !== "admin") {
      throw new Error("Admin role required.");
    }
    const loans = await ctx.db.query("loans").collect();
    return await enrichLoans(ctx, loans);
  },
});

async function enrichLoans(ctx: QueryCtx, loans: Doc<"loans">[]) {
  return await Promise.all(
    loans.map(async (loan) => {
      const tool = await ctx.db.get(loan.toolId);
      const events = await ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
        .collect();
      events.sort((a, b) => b.createdAt - a.createdAt);
      return {
        ...loan,
        toolName: tool?.name ?? "Unknown tool",
        toolCategory: tool?.category ?? "other",
        automationEvents: events.slice(0, 10),
      };
    }),
  );
}
