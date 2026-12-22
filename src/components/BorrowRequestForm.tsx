"use client";

import { FormEvent, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export function BorrowRequestForm({ toolId }: { toolId: Id<"tools"> }) {
  const createRequest = useMutation(api.loans.createRequest);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await createRequest({ toolId, startDate, endDate });
      setMessage("Borrow request sent.");
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap items-end gap-2">
      <label className="space-y-1 text-xs">
        <span className="text-[var(--ll-muted)]">Start</span>
        <input
          required
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="block rounded-md border border-[var(--ll-line)] bg-white px-2 py-1.5 text-sm"
        />
      </label>
      <label className="space-y-1 text-xs">
        <span className="text-[var(--ll-muted)]">End</span>
        <input
          required
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="block rounded-md border border-[var(--ll-line)] bg-white px-2 py-1.5 text-sm"
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="rounded-md border border-[var(--ll-ink)] px-3 py-1.5 text-sm font-medium transition hover:bg-[var(--ll-ink)] hover:text-white disabled:opacity-60"
      >
        {busy ? "Sending…" : "Request to borrow"}
      </button>
      {message ? <p className="w-full text-xs text-emerald-700">{message}</p> : null}
      {error ? <p className="w-full text-xs text-red-700">{error}</p> : null}
    </form>
  );
}
