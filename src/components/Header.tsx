"use client";

import Link from "next/link";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { APP_NAME } from "@/lib/constants";
import type { UserView } from "@/lib/types";

const nav = [
  { href: "/dashboard", label: "All tools" },
  { href: "/dashboard/my-listings", label: "My listings" },
  { href: "/dashboard/my-requests", label: "My requests" },
  { href: "/dashboard/incoming", label: "Incoming" },
];

export function Header({ variant = "app" }: { variant?: "public" | "app" }) {
  const me = useQuery(api.users.me) as UserView | null | undefined;

  return (
    <header className="relative z-20 border-b border-[var(--ll-line)] bg-[var(--ll-surface)]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href={variant === "public" ? "/" : "/dashboard"} className="group">
          <span className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ll-ink)] transition-colors group-hover:text-[var(--ll-accent)]">
            {APP_NAME}
          </span>
        </Link>

        {variant === "app" ? (
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-1.5 text-sm text-[var(--ll-muted)] transition-colors hover:bg-[var(--ll-accent-soft)] hover:text-[var(--ll-ink)]"
              >
                {item.label}
              </Link>
            ))}
            {me?.role === "admin" ? (
              <Link
                href="/dashboard/admin"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-[var(--ll-accent)] transition-colors hover:bg-[var(--ll-accent-soft)]"
              >
                Admin
              </Link>
            ) : null}
          </nav>
        ) : null}

        <div className="flex items-center gap-3">
          <SignedOut>
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-md bg-[var(--ll-ink)] px-4 py-2 text-sm font-medium text-[var(--ll-bg)] transition hover:bg-[var(--ll-accent)]"
              >
                Sign in to lend or borrow
              </button>
            </SignInButton>
          </SignedOut>
          <SignedIn>
            <UserButton />
          </SignedIn>
        </div>
      </div>
    </header>
  );
}
