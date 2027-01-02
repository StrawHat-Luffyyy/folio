"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect } from "react";
import { forgetVisitor, identifyVisitor, reportError } from "@/lib/analytics/client";
import { recordSignUp } from "@/lib/analytics/sign-up";
import { recordPlan } from "@/lib/analytics/subscription";
import { planOf, type Plan } from "@/lib/billing/plan";

// Outside the component, so a remount can't record the same thing twice.
let recordedFor: string | null = null;
/** The plan the server handled last since this page loaded, or null while there is a new one to handle. */
let handled: { userId: string; plan: Plan | null } | null = null;

/** When to tell the server about a new plan, in ms. Clerk may need a moment, and a connection can drop. */
const TRIES = [0, 5_000, 30_000];

/** Keeps PostHog's idea of who is visiting in step with Clerk's, and notices when their plan changes. */
export function Identity() {
  const { isLoaded, user } = useUser();
  const { has } = useAuth();
  const userId = user?.id;
  const isNew = user && !user.publicMetadata.signUpRecorded;
  const plan = userId && has ? planOf(has) : null;
  const wasPro = (user?.publicMetadata.planSeen ?? "free") !== "free";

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
    if (!userId || !plan) return;
    // Someone who never had Pro has nothing to handle. Pro is always checked once, because only the server can
    // tell whether it is still the same one.
    if (plan === "free" && !wasPro && handled?.userId !== userId) return;
    const isHandled = () => handled?.userId === userId && handled.plan === plan;
    if (!isHandled()) handled = { userId, plan: null };
    let timer: ReturnType<typeof setTimeout>;
    let isStopped = false;
    function attempt(index: number) {
      if (isStopped || index >= TRIES.length || isHandled()) return;
      timer = setTimeout(async () => {
        try {
          const now = await recordPlan();
          if (now && !isStopped) handled = { userId: userId!, plan: now };
        } catch (error) {
          if (index === TRIES.length - 1) reportError(error);
        }
        attempt(index + 1);
      }, TRIES[index]);
    }
    attempt(0);
    return () => {
      isStopped = true;
      clearTimeout(timer);
    };
  }, [userId, plan, wasPro]);

  return null;
}
