import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  ACTIVE_LOAN_STATUSES,
  isToolCategory,
  isToolCondition,
} from "./lib/constants";
import { assertAdmin, requireUser } from "./lib/rbac";

/**
 * Public catalog — data minimization enforced here:
 * only `_id`, `name`, and `category` are projected. Never expose owner PII.
 */
export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").collect();
    const approvedLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const onLoanToolIds = new Set(approvedLoans.map((loan) => loan.toolId));

    return tools
      .filter((tool) => !onLoanToolIds.has(tool._id))
      .map((tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
      }));
  },
});

export const listAllAuthenticated = query({
  args: {
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);

    const tools =
      args.category && isToolCategory(args.category)
        ? await ctx.db
            .query("tools")
            .withIndex("by_category", (q) => q.eq("category", args.category as never))
            .collect()
        : await ctx.db.query("tools").collect();

    const approvedLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();
    const onLoanToolIds = new Set(approvedLoans.map((loan) => loan.toolId));

    const owners = await Promise.all(tools.map((tool) => ctx.db.get(tool.ownerId)));

    return tools.map((tool, index) => {
      const owner = owners[index];
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        shortDescription: tool.shortDescription,
        ownerId: tool.ownerId,
        ownerName: owner?.name ?? "Neighbor",
        trustedLender: owner?.trustedLender ?? false,
        availability: onLoanToolIds.has(tool._id) ? ("on_loan" as const) : ("available" as const),
        createdAt: tool.createdAt,
        updatedAt: tool.updatedAt,
      };
    });
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    shortDescription: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    if (!isToolCategory(args.category)) {
      throw new Error("Invalid category.");
    }
    if (!isToolCondition(args.condition)) {
      throw new Error("Invalid condition.");
    }
    const name = args.name.trim();
    const shortDescription = args.shortDescription.trim();
    if (!name || name.length > 120) {
      throw new Error("Tool name is required (max 120 characters).");
    }
    if (!shortDescription || shortDescription.length > 500) {
      throw new Error("shortDescription is required (max 500 characters).");
    }

    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name,
      category: args.category,
      condition: args.condition,
      shortDescription,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    shortDescription: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }
    // Owners edit their own listings; admins remove via removeAny.
    if (tool.ownerId !== user._id) {
      throw new Error("You can only edit your own listings.");
    }

    if (!isToolCategory(args.category)) {
      throw new Error("Invalid category.");
    }
    if (!isToolCondition(args.condition)) {
      throw new Error("Invalid condition.");
    }

    await ctx.db.patch(args.toolId, {
      name: args.name.trim(),
      category: args.category,
      condition: args.condition,
      shortDescription: args.shortDescription.trim(),
      updatedAt: Date.now(),
    });
    return args.toolId;
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }
    if (tool.ownerId !== user._id) {
      throw new Error("You can only delete your own listings.");
    }

    const active = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "approved"),
      )
      .first();
    if (active) {
      throw new Error("Cannot delete a tool that is currently on loan.");
    }

    await ctx.db.delete(args.toolId);
    return args.toolId;
  },
});

/** Admin-only: remove any listing. */
export const removeAny = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    assertAdmin(user);

    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }

    await ctx.db.delete(args.toolId);
    return args.toolId;
  },
});

export function toolHasActiveLoan(
  loans: { toolId: string; status: string }[],
  toolId: string,
): boolean {
  return loans.some(
    (loan) =>
      loan.toolId === toolId &&
      ACTIVE_LOAN_STATUSES.includes(loan.status as (typeof ACTIVE_LOAN_STATUSES)[number]),
  );
}
