/**
 * Pure RBAC / ownership guards — unit-testable without the Convex runtime.
 * Convex `convex/lib/rbac.ts` derives the actor from `ctx.auth.getUserIdentity()`
 * and then applies these rules. Never trust client-supplied userId or role.
 */

export type Role = "admin" | "user";

export interface Actor {
  id: string;
  role: Role;
}

export type ResourceAction =
  | "create_listing"
  | "edit_own_listing"
  | "delete_own_listing"
  | "remove_any_listing"
  | "request_borrow"
  | "cancel_own_pending"
  | "approve_incoming"
  | "decline_incoming"
  | "mark_returned"
  | "view_all_loans"
  | "toggle_trusted_lender"
  | "view_admin_panel";

export function assertIsAdmin(actor: Actor): void {
  if (actor.role !== "admin") {
    throw new Error("Admin role required.");
  }
}

export function isOwner(actor: Actor, ownerId: string): boolean {
  return actor.id === ownerId;
}

export function canManageOwnListing(actor: Actor, ownerId: string): boolean {
  return isOwner(actor, ownerId);
}

export function canAdminRemoveAnyListing(actor: Actor): boolean {
  return actor.role === "admin";
}

export function canApproveDeclineOrReturn(actor: Actor, toolOwnerId: string): boolean {
  return isOwner(actor, toolOwnerId);
}

export function canCancelOwnPendingRequest(actor: Actor, borrowerId: string): boolean {
  return isOwner(actor, borrowerId);
}

export function canToggleTrustedLender(actor: Actor): boolean {
  return actor.role === "admin";
}

export function canViewAllLoans(actor: Actor): boolean {
  return actor.role === "admin";
}

/**
 * Central permission matrix for documentation and exhaustive tests.
 * Ownership-scoped actions still require matching resource ids.
 */
export function canPerform(
  actor: Actor,
  action: ResourceAction,
  resource?: { ownerId?: string; borrowerId?: string },
): boolean {
  switch (action) {
    case "create_listing":
    case "request_borrow":
      return true;
    case "edit_own_listing":
    case "delete_own_listing":
      return Boolean(resource?.ownerId && canManageOwnListing(actor, resource.ownerId));
    case "remove_any_listing":
    case "view_all_loans":
    case "toggle_trusted_lender":
    case "view_admin_panel":
      return actor.role === "admin";
    case "cancel_own_pending":
      return Boolean(
        resource?.borrowerId && canCancelOwnPendingRequest(actor, resource.borrowerId),
      );
    case "approve_incoming":
    case "decline_incoming":
    case "mark_returned":
      return Boolean(
        resource?.ownerId && canApproveDeclineOrReturn(actor, resource.ownerId),
      );
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}
