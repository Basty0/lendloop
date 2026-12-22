"use client";

import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { PublicTool } from "@/lib/types";

export function PublicToolList() {
  const tools = useQuery(api.tools.listPublicAvailable) as PublicTool[] | undefined;

  if (tools === undefined) {
    return <p className="text-[var(--ll-muted)]">Loading available tools…</p>;
  }

  if (tools.length === 0) {
    return (
      <p className="text-[var(--ll-muted)]">
        No tools listed yet. Sign in to be the first to lend.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-[var(--ll-line)] border-y border-[var(--ll-line)]">
      {tools.map((tool: PublicTool) => (
        <li
          key={tool._id}
          className="flex items-baseline justify-between gap-4 py-3 animate-[ll-fade_0.5s_ease-out]"
        >
          <span className="font-medium text-[var(--ll-ink)]">{tool.name}</span>
          <span className="text-sm capitalize text-[var(--ll-muted)]">
            {tool.category}
          </span>
        </li>
      ))}
    </ul>
  );
}
