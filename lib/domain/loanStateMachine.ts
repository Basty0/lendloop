/**
 * Loan lifecycle state machine (domain layer).
 *
 * Invariants:
 * - Transitions are explicit and exhaustive; unknown edges are rejected.
 * - Actor capability is checked separately from graph reachability so RBAC
 *   stays orthogonal to status rules (owner vs borrower vs admin).
 * - Terminal states (`declined`, `returned`, `cancelled`) have no outbound edges.
 */

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
  "cancelled",
] as const;

export type LoanStatus = (typeof LOAN_STATUSES)[number];

export type LoanActorKind = "borrower" | "owner" | "admin";

/** Allowed status transitions (graph reachability only). */
export const LOAN_TRANSITIONS: Readonly<Record<LoanStatus, readonly LoanStatus[]>> = {
  pending: ["approved", "declined", "cancelled"],
  approved: ["returned"],
  declined: [],
  returned: [],
  cancelled: [],
};

/**
 * Which actor kinds may perform a specific transition.
 * Admins may view all loans but do not override owner/borrower actions here —
 * platform admins remove listings / toggle trusted lenders instead.
 */
export const LOAN_TRANSITION_ACTORS = {
  "pending->approved": ["owner"],
  "pending->declined": ["owner"],
  "pending->cancelled": ["borrower"],
  "approved->returned": ["owner"],
} as const satisfies Record<string, readonly LoanActorKind[]>;

export function isLoanStatus(value: string): value is LoanStatus {
  return (LOAN_STATUSES as readonly string[]).includes(value);
}

export function isTerminalStatus(status: LoanStatus): boolean {
  return LOAN_TRANSITIONS[status].length === 0;
}

export function canTransitionStatus(from: LoanStatus, to: LoanStatus): boolean {
  return LOAN_TRANSITIONS[from].includes(to);
}

export function actorsForTransition(
  from: LoanStatus,
  to: LoanStatus,
): readonly LoanActorKind[] {
  const key = `${from}->${to}`;
  return (
    (LOAN_TRANSITION_ACTORS as Record<string, readonly LoanActorKind[]>)[key] ??
    []
  );
}

export type TransitionResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Validate a proposed lifecycle change for a given actor kind.
 * Does not perform auth — callers must derive actorKind from Convex identity.
 */
export function assertLoanTransition(
  from: LoanStatus,
  to: LoanStatus,
  actorKind: LoanActorKind,
): TransitionResult {
  if (!canTransitionStatus(from, to)) {
    return {
      ok: false,
      reason: `Illegal loan transition: ${from} → ${to}.`,
    };
  }

  const allowedActors = actorsForTransition(from, to);
  if (!allowedActors.includes(actorKind)) {
    return {
      ok: false,
      reason: `Actor "${actorKind}" cannot perform ${from} → ${to}.`,
    };
  }

  return { ok: true };
}

/** Convenience: resolve actor kind from ownership flags. */
export function resolveLoanActorKind(options: {
  isBorrower: boolean;
  isOwner: boolean;
}): LoanActorKind | null {
  if (options.isOwner) return "owner";
  if (options.isBorrower) return "borrower";
  return null;
}
