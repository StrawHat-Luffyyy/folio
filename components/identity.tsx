"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect } from "react";
import { forgetVisitor, identifyVisitor, reportError } from "@/lib/analytics/client";
import { recordSignUp } from "@/lib/analytics/sign-up";

// Outside the component, so a remount can't record the same sign-up twice.
let recordedFor: string | null = null;

/** Keeps PostHog's idea of who is visiting in step with Clerk's. */
export function Identity() {
  const { isLoaded, user } = useUser();
  const userId = user?.id;
  const isNew = user && !user.publicMetadata.signUpRecorded;

  useEffect(() => {
    if (!isLoaded) return;
    if (userId) identifyVisitor(userId);
    else forgetVisitor();
  }, [isLoaded, userId]);

  useEffect(() => {
    if (!userId || !isNew || recordedFor === userId) return;
    recordedFor = userId;
    recordSignUp().catch(reportError);
  }, [userId, isNew]);

  return null;
}
