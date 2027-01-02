import { AI_EDITS, type Plan } from "@/lib/billing/plan";
import { Upgrade } from "./paywall";

/** How many AI edits are left this month. */
export function EditsLeft({
  plan,
  used,
  siteId,
  className = "",
}: {
  plan: Plan;
  used: number;
  siteId: string;
  className?: string;
}) {
  // After a downgrade, more can be used than there are.
  const left = Math.max(0, AI_EDITS[plan] - used);
  return (
    <div className={`flex items-center gap-3 text-sm whitespace-nowrap text-soft ${className}`}>
      <p>
        {left === 0 ? "No" : left} AI {left === 1 ? "edit" : "edits"} left
      </p>
      {plan === "free" && (
        <Upgrade reason={left === 0 ? "ai_edits" : "manual"} back={siteId}>
          Upgrade
        </Upgrade>
      )}
    </div>
  );
}
