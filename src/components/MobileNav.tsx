"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { UserView } from "@/lib/types";

const links = [
  { href: "/dashboard", label: "Tools" },
  { href: "/dashboard/my-listings", label: "Listings" },
  { href: "/dashboard/my-requests", label: "Requests" },
  { href: "/dashboard/incoming", label: "Incoming" },
];

export function MobileNav() {
  const me = useQuery(api.users.me) as UserView | null | undefined;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--ll-line)] bg-[var(--ll-surface)]/95 backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-6xl items-stretch justify-around px-2 py-2 text-xs">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="block px-2 py-2 text-[var(--ll-muted)] hover:text-[var(--ll-ink)]"
            >
              {link.label}
            </Link>
          </li>
        ))}
        {me?.role === "admin" ? (
          <li>
            <Link
              href="/dashboard/admin"
              className="block px-2 py-2 font-medium text-[var(--ll-accent)]"
            >
              Admin
            </Link>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
