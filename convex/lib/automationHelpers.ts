import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import {
  isValidIdempotencyKey,
  normalizeIdempotencyKey,
} from "./idempotency";

export async function insertAutomationEvent(
  ctx: MutationCtx,
  args: {
    loanId?: Id<"loans">;
    type: string;
    status: string;
    message: string;
    idempotencyKey: string;
    metadata?: unknown;
  },
): Promise<{ created: boolean; eventId: Id<"automationEvents"> | null }> {
  const key = normalizeIdempotencyKey(args.idempotencyKey);
  if (!isValidIdempotencyKey(key)) {
    throw new Error("Invalid idempotency key.");
  }

  const existing = await ctx.db
    .query("idempotencyKeys")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();

  if (existing) {
    const existingEvent = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) => q.eq("idempotencyKey", key))
      .unique();
    return { created: false, eventId: existingEvent?._id ?? null };
  }

  const now = Date.now();
  const eventId = await ctx.db.insert("automationEvents", {
    loanId: args.loanId,
    type: args.type,
    status: args.status,
    message: args.message,
    idempotencyKey: key,
    metadata: args.metadata,
    createdAt: now,
  });

  await ctx.db.insert("idempotencyKeys", {
    key,
    resourceType: "automationEvent",
    resourceId: eventId,
    createdAt: now,
  });

  return { created: true, eventId };
}
