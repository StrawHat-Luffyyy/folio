"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect } from "react";
import { forgetVisitor, identifyVisitor, reportError } from "@/lib/analytics/client";
import { recordSignUp } from "@/lib/analytics/sign-up";
import { recordSubscription } from "@/lib/analytics/subscription";
import { planOf } from "@/lib/billing/plan";

// Outside the component, so a remount can't record the same thing twice.
let recordedFor: string | null = null;
let recordedProFor: string | null = null;

/** Keeps PostHog's idea of who is visiting in step with Clerk's, and notices when they become Pro. */
export function Identity() {
  const { isLoaded, user } = useUser();
  const { has } = useAuth();
  const userId = user?.id;
  const isNew = user && !user.publicMetadata.signUpRecorded;
  const isNewPro = user && !user.publicMetadata.subscriptionRecorded && has && planOf(has) === "pro";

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

  useEffect(() => {
    if (!userId || !isNewPro || recordedProFor === userId) return;
    recordedProFor = userId;
    recordSubscription().catch(reportError);
  }, [userId, isNewPro]);

  return null;
}
