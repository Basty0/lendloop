"use client";

import { useMutation } from "convex/react";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef } from "react";
import { api } from "../../convex/_generated/api";

/** Sync the Clerk identity into Convex once per signed-in session. */
export function EnsureUser() {
  const { isSignedIn } = useAuth();
  const ensureUser = useMutation(api.users.ensureUser);
  const synced = useRef(false);

  useEffect(() => {
    if (!isSignedIn || synced.current) {
      return;
    }
    synced.current = true;
    void ensureUser().catch((error: unknown) => {
      synced.current = false;
      console.error("Failed to sync user", error);
    });
  }, [isSignedIn, ensureUser]);

  return null;
}
