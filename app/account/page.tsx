import { UserProfile } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { io } from "next/cache";
import { CheckoutWatch } from "@/components/billing/checkout-watch";
import { ButtonLink } from "@/components/button";
import { AI_EDITS, planOf, pricingPath, resetDay } from "@/lib/billing/plan";
import { usedEdits } from "@/lib/site/store";
import { DashboardFrame } from "../dashboard/frame";

export const metadata: Metadata = { title: "Your account" };

/** The plan and what is used of it. Clerk's own screens below it have the rest, with invoices and cancelling. */
export default async function AccountPage() {
  const { userId, has } = await auth.protect();
  // Prisma makes a random id for each query, which Next refuses while it prefetches the page.
  await io();
  const used = await usedEdits(userId);
  const plan = planOf(has);
  const all = AI_EDITS[plan];
  return (
    <DashboardFrame title="Your account" hasBack>
      <section
        aria-labelledby="plan-title"
        className="mt-10 grid gap-x-10 gap-y-5 border-t border-line pt-8 desk:grid-cols-[16rem_minmax(0,1fr)]"
      >
        <div>
          <h2 id="plan-title" className="text-heading">
            {plan === "pro" ? "Pro" : "Free"} plan
          </h2>
          <p className="mt-1.5 text-sm text-pretty text-soft">
            {plan === "pro"
              ? "Change or cancel it under Billing below."
              : `Pro has ${AI_EDITS.pro} AI edits a month, your full visitor history and no badge.`}
          </p>
        </div>
        <div className="max-w-lg min-w-0">
          <div className="flex justify-between gap-4 text-sm">
            <p>AI edits this month</p>
            <p className="text-soft tabular-nums">
              {used} of {all} used
            </p>
          </div>
          <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-solid" style={{ width: `${Math.min(100, (used / all) * 100)}%` }} />
          </div>
          <p className="mt-3 text-sm text-muted">
            You get {all} new ones on {resetDay(new Date())}.
          </p>
          {plan === "free" && (
            <ButtonLink href={pricingPath("settings")} className="mt-5">
              Go Pro
            </ButtonLink>
          )}
        </div>
      </section>
      <section aria-labelledby="profile-title" className="mt-10 border-t border-line pt-8">
        <h2 id="profile-title" className="text-heading">
          Profile, security and billing
        </h2>
        <CheckoutWatch source="settings" />
        <div className="ph-no-capture mt-5">
          <UserProfile routing="hash" />
        </div>
      </section>
    </DashboardFrame>
  );
}
