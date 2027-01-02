import { useState } from "react";
import { Button } from "@/components/button";
import { Dialog } from "@/components/dialog";
import type { Plan } from "@/lib/billing/plan";
import { suggestSlug } from "@/lib/site/slug";
import { SlugField, useSlugCheck } from "./slug-field";

/** Before the first publish: which address the site gets. */
export function ClaimDialog({
  siteId,
  title,
  plan,
  isPublishing,
  refusal,
  onPublish,
  onClose,
}: {
  siteId: string;
  title: string;
  plan: Plan;
  isPublishing: boolean;
  /** Why the server wouldn't take a name. */
  refusal: { slug: string; reason: string } | null;
  onPublish: (slug: string) => void;
  onClose: () => void;
}) {
  const [slug, setSlug] = useState(() => suggestSlug(title));
  const check = useSlugCheck(siteId, slug);
  /** The refusal that was there when the name was last edited. It may be free by now, so it's checked anew. */
  const [old, setOld] = useState<typeof refusal>(null);
  const refused = refusal !== old && refusal?.slug === slug ? refusal.reason : undefined;
  const isOff = isPublishing || check.problem !== null || refused !== undefined;

  return (
    <Dialog title="Claim your link" hasClose onClose={onClose} className="w-[min(28rem,calc(100%-1.5rem))]">
      <p className="mt-1 text-soft">This is where people will find you. You can change it later in the site’s settings.</p>
      <form
        noValidate
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isOff) onPublish(slug);
        }}
      >
        <SlugField
          id="claim"
          hasFocus
          slug={slug}
          check={check}
          refusal={refused}
          onChange={(text) => {
            setSlug(text);
            setOld(refusal);
          }}
        />
        <Button type="submit" disabled={isOff} className="mt-4 w-full disabled:opacity-40">
          {isPublishing ? "Publishing…" : "Publish my site"}
        </Button>
        {plan === "free" && (
          <p className="mt-3 text-center text-sm text-pretty text-muted">
            On the Free plan, your page ends with a small “Made with Folio” link.
          </p>
        )}
      </form>
    </Dialog>
  );
}
