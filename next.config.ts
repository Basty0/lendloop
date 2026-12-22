import type { NextConfig } from "next";

/**
 * Build must succeed in CI without live Clerk/Convex credentials.
 * Placeholders are only used when env vars are unset; runtime still requires real keys.
 */
const clerkPublishable =
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  "pk_test_build_placeholder_lendloop";
const clerkSecret =
  process.env.CLERK_SECRET_KEY || "sk_test_build_placeholder_lendloop";
const convexUrl =
  process.env.NEXT_PUBLIC_CONVEX_URL || "https://placeholder.convex.cloud";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: clerkPublishable,
    CLERK_SECRET_KEY: clerkSecret,
    NEXT_PUBLIC_CONVEX_URL: convexUrl,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
