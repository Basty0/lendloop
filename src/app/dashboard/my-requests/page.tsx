"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { AutomationActivity } from "@/components/AutomationActivity";
import type { LoanView } from "@/lib/types";

export default function MyRequestsPage() {
  const loans = useQuery(api.loans.listMine) as LoanView[] | undefined;
  const cancelMine = useMutation(api.loans.cancelMine);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          My requests
        </h1>
        <p className="mt-2 text-[var(--ll-muted)]">
          Loans you requested, with status and recent automation activity.
        </p>
      </div>

      {loans === undefined ? (
        <p className="text-[var(--ll-muted)]">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="text-[var(--ll-muted)]">You have not requested any tools yet.</p>
      ) : (
        <ul className="divide-y divide-[var(--ll-line)] border-y border-[var(--ll-line)]">
          {loans.map((loan: LoanView) => (
            <li key={loan._id} className="space-y-3 py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{loan.toolName}</h2>
                  <p className="text-sm text-[var(--ll-muted)]">
                    {loan.startDate} → {loan.endDate} ·{" "}
                    <span className="font-medium text-[var(--ll-ink)]">
                      {loan.status}
                    </span>
                  </p>
                </div>
                {loan.status === "pending" ? (
                  <button
                    type="button"
                    onClick={() => void cancelMine({ loanId: loan._id })}
                    className="rounded-md border border-[var(--ll-line)] px-3 py-1.5 text-sm hover:bg-white"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--ll-muted)]">
                  Automation activity
                </p>
                <AutomationActivity events={loan.automationEvents} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
