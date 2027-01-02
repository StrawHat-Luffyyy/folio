import { PricingTable } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountButton } from "@/components/account-button";
import { CheckoutWatch } from "@/components/billing/checkout-watch";
import { Logo } from "@/components/logo";
import { isId } from "@/lib/site/store";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Build and publish for free. Upgrade when you want more AI help and the full picture of who visits.",
};

export default function PricingPage({ searchParams }: PageProps<"/pricing">) {
  return (
    <div className="min-h-dvh">
      <header className="wrap flex items-center justify-between py-4">
        <Logo />
        <AccountButton />
      </header>
      <main className="wrap pt-8 pb-28 desk:pt-14">
        <h1 className="text-title text-balance">
          Free to start. <span className="text-soft">Pro when it counts.</span>
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-soft">
          Build and publish for free, with 10 AI edits a month. Upgrade when you want more AI help and the full picture of
          who visits. You can cancel at any time.
        </p>
        <div className="mt-10 desk:mt-14">
          <Suspense fallback={<Waiting />}>
            <Plans searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Plans({ searchParams }: Pick<PageProps<"/pricing">, "searchParams">) {
  const { from, back } = await searchParams;
  return (
    <>
      <CheckoutWatch source={from === "paywall" || from === "settings" ? from : "pricing"} />
      <PricingTable
        fallback={<Waiting />}
        highlightedPlan="pro"
        newSubscriptionRedirectUrl={after(back)}
      />
    </>
  );
}

/** Where people go after paying. Only to one of our own pages, whatever the address says. */
function after(back: string | string[] | undefined): string {
  if (back === "new") return "/new";
  if (typeof back !== "string") return "/dashboard";
  const site = back.replace(/^views-/, "");
  if (!isId(site)) return "/dashboard";
  return site === back ? `/editor/${site}` : `/dashboard/${site}`;
}

function Waiting() {
  return (
    <div role="status" className="grid gap-4 motion-safe:animate-pulse desk:grid-cols-2">
      <span className="sr-only">Loading the plans…</span>
      <div className="h-80 rounded-card bg-surface" />
      <div className="h-80 rounded-card bg-surface" />
    </div>
  );
}
