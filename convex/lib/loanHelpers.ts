import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { dateRangesOverlap } from "./dates";

/** Block overlapping approved (active) loans for a tool. */
export async function assertNoApprovedOverlap(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  startDate: string,
  endDate: string,
  excludeLoanId?: Id<"loans">,
): Promise<void> {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();

  const conflicting = loans.find((loan) => {
    if (excludeLoanId && loan._id === excludeLoanId) {
      return false;
    }
    if (loan.status !== "approved") {
      return false;
    }
    return dateRangesOverlap(startDate, endDate, loan.startDate, loan.endDate);
  });

  if (conflicting) {
    throw new Error("Requested dates overlap an approved loan for this tool.");
  }
}
