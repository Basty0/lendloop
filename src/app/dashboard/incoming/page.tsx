"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { AutomationActivity } from "@/components/AutomationActivity";
import type { LoanView } from "@/lib/types";

export default function IncomingRequestsPage() {
  const loans = useQuery(api.loans.listIncoming) as LoanView[] | undefined;
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Incoming requests
        </h1>
        <p className="mt-2 text-[var(--ll-muted)]">
          Approve, decline, or mark returned for requests on your tools.
        </p>
      </div>

      {loans === undefined ? (
        <p className="text-[var(--ll-muted)]">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="text-[var(--ll-muted)]">No requests on your tools yet.</p>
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
                <div className="flex flex-wrap gap-2">
                  {loan.status === "pending" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void approve({ loanId: loan._id })}
                        className="rounded-md bg-[var(--ll-accent)] px-3 py-1.5 text-sm font-medium text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void decline({ loanId: loan._id })}
                        className="rounded-md border border-[var(--ll-line)] px-3 py-1.5 text-sm hover:bg-white"
                      >
                        Decline
                      </button>
                    </>
                  ) : null}
                  {loan.status === "approved" ? (
                    <button
                      type="button"
                      onClick={() => void markReturned({ loanId: loan._id })}
                      className="rounded-md bg-[var(--ll-ink)] px-3 py-1.5 text-sm font-medium text-white"
                    >
                      Mark returned
                    </button>
                  ) : null}
                </div>
              </div>
              <AutomationActivity events={loan.automationEvents} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
