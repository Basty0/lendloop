import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export type AppRole = "admin" | "user";

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}

type Ctx = QueryCtx | MutationCtx;

/** Derive the Clerk subject from Convex auth — never trust client-supplied ids. */
export async function requireIdentity(ctx: Ctx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new AuthError("Authentication required.");
  }
  return identity;
}

export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  await requireIdentity(ctx);
  const user = await getCurrentUser(ctx);
  if (!user) {
    throw new AuthError("User profile not synced. Call ensureUser first.");
  }
  return user;
}

export function assertAdmin(user: Doc<"users">): void {
  if (user.role !== "admin") {
    throw new ForbiddenError("Admin role required.");
  }
}

export function assertOwner(
  actor: Doc<"users">,
  ownerId: Id<"users">,
  message = "You can only manage your own resources.",
): void {
  if (actor._id !== ownerId && actor.role !== "admin") {
    throw new ForbiddenError(message);
  }
}

export function canManageTool(actor: Doc<"users">, tool: Doc<"tools">): boolean {
  return actor.role === "admin" || actor._id === tool.ownerId;
}

export function canActOnIncomingLoan(actor: Doc<"users">, loan: Doc<"loans">): boolean {
  return actor.role === "admin" || actor._id === loan.ownerId;
}

export function canActOnOwnRequest(actor: Doc<"users">, loan: Doc<"loans">): boolean {
  return actor._id === loan.borrowerId;
}

export function isAdmin(user: Doc<"users"> | null | undefined): boolean {
  return user?.role === "admin";
}
