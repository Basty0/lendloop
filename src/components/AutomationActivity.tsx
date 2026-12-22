"use client";

import { formatRelativeTime } from "@/lib/constants";

type Event = {
  _id: string;
  message: string;
  status: string;
  type: string;
  createdAt: number;
};

export function AutomationActivity({ events }: { events: Event[] }) {
  if (!events.length) {
    return (
      <p className="text-xs text-[var(--ll-muted)]">No automation activity yet.</p>
    );
  }

  return (
    <ul className="space-y-1.5">
      {events.slice(0, 5).map((event) => (
        <li
          key={event._id}
          className="flex items-start justify-between gap-3 text-xs text-[var(--ll-muted)]"
        >
          <span>{event.message}</span>
          <span className="shrink-0 tabular-nums">
            {formatRelativeTime(event.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}
