import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertAdmin, getCurrentUser, requireIdentity, requireUser } from "./lib/rbac";

/**
 * Bootstrap / sync the signed-in Clerk user into the `users` table.
 * Role is taken from Clerk publicMetadata.role when present ("admin" | "user"),
 * otherwise defaults to "user". Existing admins keep their role unless Clerk
 * metadata explicitly sets a different role on sync.
 */
export const ensureUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    const now = Date.now();
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();

    const metadataRole = (identity as { publicMetadata?: { role?: string } }).publicMetadata
      ?.role;
    const clerkRole =
      metadataRole === "admin" || metadataRole === "user" ? metadataRole : undefined;

    if (existing) {
      const nextRole = clerkRole ?? existing.role;
      await ctx.db.patch(existing._id, {
        email: identity.email ?? existing.email,
        name: identity.name ?? existing.name,
        role: nextRole,
        updatedAt: now,
      });
      return await ctx.db.get(existing._id);
    }

    const userId = await ctx.db.insert("users", {
      clerkId: identity.subject,
      email: identity.email,
      name: identity.name,
      role: clerkRole ?? "user",
      trustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
    return await ctx.db.get(userId);
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    return await getCurrentUser(ctx);
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const actor = await requireUser(ctx);
    assertAdmin(actor);

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new Error("User not found.");
    }

    await ctx.db.patch(args.userId, {
      trustedLender: args.trusted,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.userId);
  },
});

/**
 * Promote or demote a user by Convex document id (admin-only).
 * Prefer setting Clerk publicMetadata.role = "admin" for durable bootstrap,
 * then call ensureUser after re-login. This mutation is useful from the admin panel.
 */
export const setRole = mutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("user")),
  },
  handler: async (ctx, args) => {
    const actor = await requireUser(ctx);
    assertAdmin(actor);

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new Error("User not found.");
    }

    await ctx.db.patch(args.userId, {
      role: args.role,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(args.userId);
  },
});

export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    const actor = await requireUser(ctx);
    assertAdmin(actor);
    return await ctx.db.query("users").collect();
  },
});
