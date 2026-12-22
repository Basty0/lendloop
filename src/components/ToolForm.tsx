"use client";

import { FormEvent, useState } from "react";
import { TOOL_CATEGORIES, TOOL_CONDITIONS } from "@/lib/constants";

export type ToolFormValues = {
  name: string;
  category: string;
  condition: string;
  shortDescription: string;
};

export function ToolForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<ToolFormValues>;
  submitLabel: string;
  onSubmit: (values: ToolFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<ToolFormValues>({
    name: initial?.name ?? "",
    category: initial?.category ?? TOOL_CATEGORIES[0],
    condition: initial?.condition ?? "good",
    shortDescription: initial?.shortDescription ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(values);
      if (!initial) {
        setValues({
          name: "",
          category: TOOL_CATEGORIES[0],
          condition: "good",
          shortDescription: "",
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium text-[var(--ll-ink)]">Name</span>
          <input
            required
            maxLength={120}
            value={values.name}
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
            className="w-full rounded-md border border-[var(--ll-line)] bg-white px-3 py-2 text-sm outline-none ring-[var(--ll-accent)] focus:ring-2"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Category</span>
          <select
            value={values.category}
            onChange={(e) => setValues((v) => ({ ...v, category: e.target.value }))}
            className="w-full rounded-md border border-[var(--ll-line)] bg-white px-3 py-2 text-sm outline-none ring-[var(--ll-accent)] focus:ring-2"
          >
            {TOOL_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Condition</span>
          <select
            value={values.condition}
            onChange={(e) => setValues((v) => ({ ...v, condition: e.target.value }))}
            className="w-full rounded-md border border-[var(--ll-line)] bg-white px-3 py-2 text-sm outline-none ring-[var(--ll-accent)] focus:ring-2"
          >
            {TOOL_CONDITIONS.map((condition) => (
              <option key={condition.value} value={condition.value}>
                {condition.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium">Short description</span>
          <textarea
            required
            maxLength={500}
            rows={3}
            value={values.shortDescription}
            onChange={(e) =>
              setValues((v) => ({ ...v, shortDescription: e.target.value }))
            }
            className="w-full rounded-md border border-[var(--ll-line)] bg-white px-3 py-2 text-sm outline-none ring-[var(--ll-accent)] focus:ring-2"
          />
        </label>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="rounded-md bg-[var(--ll-ink)] px-4 py-2 text-sm font-medium text-white transition hover:bg-[var(--ll-accent)] disabled:opacity-60"
      >
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
