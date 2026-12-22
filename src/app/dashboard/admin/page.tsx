"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { AutomationActivity } from "@/components/AutomationActivity";
import type { AuthenticatedTool, LoanView, UserView } from "@/lib/types";

export default function AdminPage() {
  const me = useQuery(api.users.me) as UserView | null | undefined;
  const loans = useQuery(api.loans.listAll) as LoanView[] | undefined;
  const users = useQuery(api.users.listUsers) as UserView[] | undefined;
  const tools = useQuery(api.tools.listAllAuthenticated, {}) as
    | AuthenticatedTool[]
    | undefined;
  const removeAny = useMutation(api.tools.removeAny);
  const setTrustedLender = useMutation(api.users.setTrustedLender);

  if (me === undefined) {
    return <p className="text-[var(--ll-muted)]">Loading…</p>;
  }

  if (me?.role !== "admin") {
    return (
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Admin
        </h1>
        <p className="mt-4 text-[var(--ll-muted)]">
          This panel is only available to users with the <code>admin</code> role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Admin panel
        </h1>
        <p className="mt-2 text-[var(--ll-muted)]">
          View all loans, remove listings, and toggle Trusted Lender status.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Lenders</h2>
        {users === undefined ? (
          <p className="text-[var(--ll-muted)]">Loading users…</p>
        ) : (
          <ul className="divide-y divide-[var(--ll-line)] border-y border-[var(--ll-line)]">
            {users.map((user: UserView) => (
              <li
                key={user._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{user.name ?? user.email ?? user.clerkId}</p>
                  <p className="text-xs text-[var(--ll-muted)]">
                    role: {user.role}
                    {user.trustedLender ? " · Trusted Lender" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void setTrustedLender({
                      userId: user._id,
                      trusted: !user.trustedLender,
                    })
                  }
                  className="rounded-md border border-[var(--ll-line)] px-3 py-1.5 text-sm hover:bg-white"
                >
                  {user.trustedLender ? "Remove Trusted" : "Mark Trusted"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">All listings</h2>
        {tools === undefined ? (
          <p className="text-[var(--ll-muted)]">Loading listings…</p>
        ) : (
          <ul className="divide-y divide-[var(--ll-line)] border-y border-[var(--ll-line)]">
            {tools.map((tool: AuthenticatedTool) => (
              <li
                key={tool._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{tool.name}</p>
                  <p className="text-xs capitalize text-[var(--ll-muted)]">
                    {tool.category} · {tool.ownerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeAny({ toolId: tool._id })}
                  className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                >
                  Remove listing
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">All loans</h2>
        {loans === undefined ? (
          <p className="text-[var(--ll-muted)]">Loading loans…</p>
        ) : loans.length === 0 ? (
          <p className="text-[var(--ll-muted)]">No loans yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--ll-line)] border-y border-[var(--ll-line)]">
            {loans.map((loan: LoanView) => (
              <li key={loan._id} className="space-y-2 py-4">
                <p className="font-medium">
                  {loan.toolName}{" "}
                  <span className="text-sm font-normal text-[var(--ll-muted)]">
                    · {loan.status} · {loan.startDate} → {loan.endDate}
                  </span>
                </p>
                <AutomationActivity events={loan.automationEvents} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
