"use client";

import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { BorrowRequestForm } from "@/components/BorrowRequestForm";
import { TOOL_CATEGORIES } from "@/lib/constants";
import type { AuthenticatedTool, UserView } from "@/lib/types";

export default function AllToolsPage() {
  const [category, setCategory] = useState<string>("");
  const me = useQuery(api.users.me) as UserView | null | undefined;
  const tools = useQuery(api.tools.listAllAuthenticated, {
    category: category || undefined,
  }) as AuthenticatedTool[] | undefined;

  const sorted = useMemo(() => {
    if (!tools) return [];
    return [...tools].sort((a, b) => a.name.localeCompare(b.name));
  }, [tools]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
            All tools
          </h1>
          <p className="mt-2 text-[var(--ll-muted)]">
            Browse the neighborhood board. Filter by category and request a loan.
          </p>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block text-[var(--ll-muted)]">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-w-48 rounded-md border border-[var(--ll-line)] bg-white px-3 py-2"
          >
            <option value="">All categories</option>
            {TOOL_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tools === undefined ? (
        <p className="text-[var(--ll-muted)]">Loading tools…</p>
      ) : sorted.length === 0 ? (
        <p className="text-[var(--ll-muted)]">No tools match this filter.</p>
      ) : (
        <ul className="divide-y divide-[var(--ll-line)] border-y border-[var(--ll-line)]">
          {sorted.map((tool) => {
            const isOwn = me?._id === tool.ownerId;
            return (
              <li key={tool._id} className="py-5 animate-[ll-fade_0.45s_ease-out]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">{tool.name}</h2>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          tool.availability === "available"
                            ? "bg-[var(--ll-accent-soft)] text-[var(--ll-accent)]"
                            : "bg-[#f3e6d6] text-[var(--ll-warn)]"
                        }`}
                      >
                        {tool.availability === "available" ? "available" : "on_loan"}
                      </span>
                      {tool.trustedLender ? (
                        <span className="rounded bg-[var(--ll-ink)] px-2 py-0.5 text-xs font-medium text-white">
                          Trusted Lender
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm capitalize text-[var(--ll-muted)]">
                      {tool.category} · {tool.condition.replace("_", " ")} ·{" "}
                      {tool.ownerName}
                    </p>
                    <p className="mt-2 max-w-2xl text-sm">{tool.shortDescription}</p>
                  </div>
                </div>
                {!isOwn && tool.availability === "available" ? (
                  <BorrowRequestForm toolId={tool._id} />
                ) : null}
                {isOwn ? (
                  <p className="mt-3 text-xs text-[var(--ll-muted)]">
                    This is your listing.
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
