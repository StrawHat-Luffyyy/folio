import { useState, useTransition } from "react";
import { publish } from "@/app/editor/[siteId]/actions";
import { reportError } from "@/lib/analytics/client";
import type { Plan } from "@/lib/billing/plan";
import type { Publication } from "@/lib/site/store";
import { ClaimDialog } from "./claim-dialog";
import { ShareDialog } from "./share-dialog";

type Open =
  | { dialog: "claim"; refusal: { slug: string; reason: string } | null }
  | { dialog: "share"; slug: string; title?: string; revision: number; isNew: boolean };

/** Publishing and sharing a site, with the windows both open. */
export function usePublish({
  siteId,
  title,
  plan,
  publication,
  prepare,
  onMessage,
}: {
  siteId: string;
  /** The draft's title. */
  title: string;
  plan: Plan;
  publication: Publication;
  /** Saves what isn't yet, and gives the revision to publish. Null if it can't, after saying why. */
  prepare: () => Promise<number | null>;
  onMessage: (text: string) => void;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const [isPublishing, start] = useTransition();

  function send(slug?: string) {
    const wasLive = publication.publishedRevision !== null;
    start(async () => {
      try {
        const revision = await prepare();
        if (revision === null) return setOpen(null);
        const result = await publish(siteId, revision, slug);
        if (result.status === "address") {
          setOpen({ dialog: "claim", refusal: { slug: slug ?? "", reason: result.reason } });
        } else if (result.status === "refused") {
          setOpen(null);
          onMessage(result.reason);
        } else if (wasLive) {
          onMessage("Published. Your changes are live.");
        } else {
          setOpen({ dialog: "share", slug: result.slug, title, revision, isNew: true });
        }
      } catch (error) {
        reportError(error);
        setOpen(null);
        onMessage("That didn’t work. Check your connection, then try again.");
      }
    });
  }

  return {
    isPublishing,
    publish() {
      if (isPublishing) return;
      if (publication.slug === null) setOpen({ dialog: "claim", refusal: null });
      else send();
    },
    /** `title` is the one that is live, if that is known. */
    share(title?: string) {
      const { slug, publishedRevision: revision } = publication;
      if (slug !== null && revision !== null) setOpen({ dialog: "share", slug, title, revision, isNew: false });
    },
    dialogs:
      open?.dialog === "claim" ? (
        <ClaimDialog
          siteId={siteId}
          title={title}
          plan={plan}
          isPublishing={isPublishing}
          refusal={open.refusal}
          onPublish={send}
          onClose={() => setOpen(null)}
        />
      ) : open?.dialog === "share" ? (
        <ShareDialog {...open} onClose={() => setOpen(null)} />
      ) : null,
  };
}
