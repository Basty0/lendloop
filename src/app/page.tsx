import Link from "next/link";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import { Header } from "@/components/Header";
import { PublicToolList } from "@/components/PublicToolList";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Header variant="public" />

      <main>
        <section className="relative min-h-[88vh] overflow-hidden">
          <div
            className="ll-hero-media absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage:
                "linear-gradient(120deg, rgba(28,43,36,0.72), rgba(15,106,86,0.45)), url('https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=1800&q=80')",
            }}
            aria-hidden
          />
          <div className="relative z-10 mx-auto flex min-h-[88vh] max-w-6xl flex-col justify-end px-4 pb-16 pt-24 sm:px-6 sm:pb-24">
            <p className="ll-rise font-[family-name:var(--font-display)] text-5xl leading-none tracking-tight text-white sm:text-7xl md:text-8xl">
              {APP_NAME}
            </p>
            <p className="ll-rise-delay mt-4 max-w-xl text-lg text-white/90 sm:text-xl">
              {APP_TAGLINE}
            </p>
            <div className="ll-rise-delay mt-8 flex flex-wrap gap-3">
              <SignedOut>
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="rounded-md bg-white px-5 py-3 text-sm font-semibold text-[var(--ll-ink)] transition hover:bg-[var(--ll-accent-soft)]"
                  >
                    Sign in to lend or borrow
                  </button>
                </SignInButton>
              </SignedOut>
              <SignedIn>
                <Link
                  href="/dashboard"
                  className="rounded-md bg-white px-5 py-3 text-sm font-semibold text-[var(--ll-ink)] transition hover:bg-[var(--ll-accent-soft)]"
                >
                  Open dashboard
                </Link>
              </SignedIn>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-tight">
              Tools available nearby
            </h2>
            <p className="mt-2 text-[var(--ll-muted)]">
              A read-only public board — names and categories only. Sign in to
              see availability, request a loan, or list your own tools.
            </p>
          </div>
          <PublicToolList />
        </section>
      </main>
    </div>
  );
}
