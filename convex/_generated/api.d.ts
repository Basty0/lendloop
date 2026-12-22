/* eslint-disable */
/**
 * Generated `api` utility (checked-in stub; regenerate with `npx convex dev`).
 *
 * Uses permissive FunctionReference typing so the Next.js app typechecks
 * without a live Convex deployment. Real codegen replaces this file.
 */
import type { FunctionReference } from "convex/server";

type PublicQuery = FunctionReference<"query", "public", any, any>;
type PublicMutation = FunctionReference<"mutation", "public", any, any>;
type InternalQuery = FunctionReference<"query", "internal", any, any>;
type InternalMutation = FunctionReference<"mutation", "internal", any, any>;
type InternalAction = FunctionReference<"action", "internal", any, any>;

export declare const api: {
  users: {
    ensureUser: PublicMutation;
    me: PublicQuery;
    setTrustedLender: PublicMutation;
    setRole: PublicMutation;
    listUsers: PublicQuery;
  };
  tools: {
    listPublicAvailable: PublicQuery;
    listAllAuthenticated: PublicQuery;
    listMine: PublicQuery;
    create: PublicMutation;
    update: PublicMutation;
    remove: PublicMutation;
    removeAny: PublicMutation;
  };
  loans: {
    createRequest: PublicMutation;
    cancelMine: PublicMutation;
    approve: PublicMutation;
    decline: PublicMutation;
    markReturned: PublicMutation;
    listMine: PublicQuery;
    listIncoming: PublicQuery;
    listAll: PublicQuery;
  };
  automation: {
    recordNotificationStatus: PublicMutation;
    listRecentForLoan: PublicQuery;
  };
};

export declare const internal: {
  automation: {
    getLoanNotificationPayload: InternalQuery;
    notifyLoanStatusChange: InternalAction;
    recordAutomationEvent: InternalMutation;
    listOverdueLoansInternal: InternalQuery;
    recordReminderStatusInternal: InternalMutation;
  };
};
