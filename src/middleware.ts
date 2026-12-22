import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const isProtectedRoute = createRouteMatcher(["/dashboard(.*)"]);

const publishable = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
const secret = process.env.CLERK_SECRET_KEY ?? "";
const hasLiveClerkKeys =
  Boolean(publishable) &&
  Boolean(secret) &&
  !publishable.includes("placeholder") &&
  !secret.includes("placeholder");

/**
 * Protect `/dashboard/*` when live Clerk keys are present.
 * During CI/build with placeholders, skip auth enforcement so `next build` can finish.
 */
const middleware = hasLiveClerkKeys
  ? clerkMiddleware(async (auth, request) => {
      if (isProtectedRoute(request)) {
        await auth.protect();
      }
    })
  : function passthrough(_request: NextRequest) {
      void _request;
      return NextResponse.next();
    };

export default middleware;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
