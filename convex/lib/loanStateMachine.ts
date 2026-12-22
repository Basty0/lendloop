/**
 * Loan lifecycle state machine (Convex copy of lib/domain/loanStateMachine.ts).
 * Kept inside `convex/` because the Convex bundler does not import arbitrary
 * files from the Next.js tree — keep both copies in lockstep (see parity tests).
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

export const LOAN_TRANSITIONS: Readonly<Record<LoanStatus, readonly LoanStatus[]>> = {
  pending: ["approved", "declined", "cancelled"],
  approved: ["returned"],
  declined: [],
  returned: [],
  cancelled: [],
};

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

export function resolveLoanActorKind(options: {
  isBorrower: boolean;
  isOwner: boolean;
}): LoanActorKind | null {
  if (options.isOwner) return "owner";
  if (options.isBorrower) return "borrower";
  return null;
}
