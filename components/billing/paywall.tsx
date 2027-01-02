"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Arrow, Button, ButtonLink } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { track } from "@/lib/analytics/client";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { noneLeft, PRO_INCLUDES, pricingPath, resetDay, type Plan } from "@/lib/billing/plan";

type Reason = AnalyticsEvents["paywall_shown"]["reason"];

const titles: Record<Reason, string> = {
  ai_edits: "You’re out of AI edits",
  badge: "Publish without our badge",
  stats: "See every visit",
  manual: "Get more out of Folio",
};

const words: Record<Exclude<Reason, "ai_edits">, string> = {
  badge: "On the Free plan, your page ends with a small “Made with Folio” link. Pro takes it off all your sites.",
  stats: "On the Free plan, you see the last 7 days. Pro shows all your visitors since you published.",
  manual: "You can do a lot for free. Pro is for when your site has to keep up with you.",
};

/** What Pro adds, and the way to it. A Pro user can only get here with no AI edits left, and is told when there are more. */
export function Paywall({
  reason,
  plan = "free",
  back,
  onClose,
}: {
  reason: Reason;
  plan?: Plan;
  /** See `pricingPath`. */
  back?: string;
  onClose: () => void;
}) {
  const [now] = useState(() => new Date());
  const isPro = plan === "pro";
  useEffect(() => {
    if (isPro) return;
    // React mounts twice in development. Waiting a moment counts it once.
    const timer = setTimeout(() => track("paywall_shown", { reason }));
    return () => clearTimeout(timer);
  }, [isPro, reason]);

  if (isPro) {
    return (
      <Dialog title={titles.ai_edits} hasClose onClose={onClose}>
        <p className="mt-2 text-pretty text-soft">{noneLeft("pro", now)} Until then you can change everything by hand.</p>
        <Button data-focus className="mt-6 w-full" onClick={onClose}>
          Got it
        </Button>
      </Dialog>
    );
  }
  return (
    <Dialog title={titles[reason]} hasClose onClose={onClose}>
      <p className="mt-2 text-pretty text-soft">{reason === "ai_edits" ? noneLeft("free", now) : words[reason]}</p>
      <div className="lit mt-5 rounded-card border border-line-strong bg-raised p-5">
        <h3 className="font-medium">With Pro</h3>
        <ul className="mt-3 grid gap-2.5 text-sm">
          {PRO_INCLUDES.map((item) => (
            <li key={item} className="flex items-center gap-3">
              <Icon name="check" className="size-4 shrink-0 text-soft" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <ButtonLink data-focus href={pricingPath("paywall", back)} className="group mt-5 w-full">
        See Pro
        <Arrow />
      </ButtonLink>
      <Button variant="secondary" className="mt-2 w-full" onClick={onClose}>
        {reason === "ai_edits" ? `Wait until ${resetDay(now)}` : "Not now"}
      </Button>
      {reason === "ai_edits" && (
        <p className="mt-4 text-center text-sm text-muted">You can still change everything by hand, and publish.</p>
      )}
    </Dialog>
  );
}

/** A quiet button that opens the paywall. */
export function Upgrade({
  reason,
  back,
  className = "",
  ...props
}: { reason: Reason; back?: string } & Omit<ComponentProps<"button">, "onClick" | "type">) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg desk:min-h-8 ${className}`}
        {...props}
      />
      {isOpen && <Paywall reason={reason} back={back} onClose={() => setOpen(false)} />}
    </>
  );
}
