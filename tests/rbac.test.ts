import { describe, expect, it } from "vitest";
import {
  assertIsAdmin,
  canAdminRemoveAnyListing,
  canApproveDeclineOrReturn,
  canCancelOwnPendingRequest,
  canManageOwnListing,
  canPerform,
  canToggleTrustedLender,
  canViewAllLoans,
  isOwner,
  type Actor,
} from "../lib/rbac-guards";

const admin: Actor = { id: "u-admin", role: "admin" };
const lender: Actor = { id: "u-lender", role: "user" };
const borrower: Actor = { id: "u-borrower", role: "user" };
const stranger: Actor = { id: "u-stranger", role: "user" };

describe("RBAC and ownership guards", () => {
  it("allows admins and rejects non-admins", () => {
    expect(() => assertIsAdmin(admin)).not.toThrow();
    expect(() => assertIsAdmin(lender)).toThrow(/Admin role required/);
  });

  it("checks ownership for listings", () => {
    expect(isOwner(lender, "u-lender")).toBe(true);
    expect(canManageOwnListing(lender, "u-lender")).toBe(true);
    expect(canManageOwnListing(lender, "u-other")).toBe(false);
    expect(canAdminRemoveAnyListing(admin)).toBe(true);
    expect(canAdminRemoveAnyListing(lender)).toBe(false);
  });

  it("scopes approve/decline/return to tool owners", () => {
    expect(canApproveDeclineOrReturn(lender, "u-lender")).toBe(true);
    expect(canApproveDeclineOrReturn(borrower, "u-lender")).toBe(false);
    expect(canApproveDeclineOrReturn(admin, "u-lender")).toBe(false);
  });

  it("scopes cancel to the borrower", () => {
    expect(canCancelOwnPendingRequest(borrower, "u-borrower")).toBe(true);
    expect(canCancelOwnPendingRequest(lender, "u-borrower")).toBe(false);
  });

  it("restricts trusted lender and all-loans views to admins", () => {
    expect(canToggleTrustedLender(admin)).toBe(true);
    expect(canToggleTrustedLender(lender)).toBe(false);
    expect(canViewAllLoans(admin)).toBe(true);
    expect(canViewAllLoans(lender)).toBe(false);
  });

  it("evaluates the permission matrix for borrower / lender / admin / stranger", () => {
    expect(
      canPerform(lender, "edit_own_listing", { ownerId: lender.id }),
    ).toBe(true);
    expect(
      canPerform(stranger, "edit_own_listing", { ownerId: lender.id }),
    ).toBe(false);
    expect(
      canPerform(borrower, "cancel_own_pending", { borrowerId: borrower.id }),
    ).toBe(true);
    expect(
      canPerform(stranger, "approve_incoming", { ownerId: lender.id }),
    ).toBe(false);
    expect(canPerform(admin, "view_admin_panel")).toBe(true);
    expect(canPerform(borrower, "view_admin_panel")).toBe(false);
    expect(canPerform(admin, "remove_any_listing")).toBe(true);
    expect(canPerform(lender, "remove_any_listing")).toBe(false);
  });
});
