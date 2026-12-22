"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { ToolForm } from "@/components/ToolForm";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { OwnedTool } from "@/lib/types";

export default function MyListingsPage() {
  const tools = useQuery(api.tools.listMine) as OwnedTool[] | undefined;
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);
  const [editingId, setEditingId] = useState<Id<"tools"> | null>(null);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          My listings
        </h1>
        <p className="mt-2 text-[var(--ll-muted)]">
          Create, edit, and delete tools you are willing to lend.
        </p>
      </div>

      <section className="rounded-lg border border-[var(--ll-line)] bg-[var(--ll-surface)]/70 p-5">
        <h2 className="mb-4 text-lg font-semibold">List a tool</h2>
        <ToolForm
          submitLabel="Add listing"
          onSubmit={async (values) => {
            await createTool(values);
          }}
        />
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Your tools</h2>
        {tools === undefined ? (
          <p className="text-[var(--ll-muted)]">Loading…</p>
        ) : tools.length === 0 ? (
          <p className="text-[var(--ll-muted)]">You have not listed any tools yet.</p>
        ) : (
          <ul className="space-y-6">
            {tools.map((tool: OwnedTool) => (
              <li
                key={tool._id}
                className="border-b border-[var(--ll-line)] pb-6 last:border-0"
              >
                {editingId === tool._id ? (
                  <ToolForm
                    initial={tool}
                    submitLabel="Save changes"
                    onSubmit={async (values) => {
                      await updateTool({ toolId: tool._id, ...values });
                      setEditingId(null);
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">{tool.name}</h3>
                      <p className="text-sm capitalize text-[var(--ll-muted)]">
                        {tool.category} · {tool.condition.replace("_", " ")}
                      </p>
                      <p className="mt-2 text-sm">{tool.shortDescription}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(tool._id)}
                        className="rounded-md border border-[var(--ll-line)] px-3 py-1.5 text-sm hover:bg-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeTool({ toolId: tool._id })}
                        className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
