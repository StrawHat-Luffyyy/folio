"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Upgrade } from "@/components/billing/paywall";
import { Button, ButtonLink } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { Toast, type Message } from "@/components/editor/toast";
import { SlugField, useSlugCheck } from "@/components/publish/slug-field";
import { usePublish } from "@/components/publish/use-publish";
import { reportError } from "@/lib/analytics/client";
import type { Plan } from "@/lib/billing/plan";
import { siteUrl } from "@/lib/site/address";
import type { SiteDetails } from "@/lib/site/store";
import type { PageInfo } from "@/lib/site/types";
import { remove, saveAddress, saveInfo, unpublish } from "./actions";

const field =
  "ph-no-capture mt-2 w-full rounded-control border border-line-strong bg-bg px-3 text-base transition-colors outline-none focus:border-muted";
const offLook = "disabled:opacity-40";

/** Everything about a site that isn't on its page. `children` are its views. */
export function Settings({
  siteId,
  site: { info, revision, slug, publishedRevision },
  plan,
  children,
}: {
  siteId: string;
  site: SiteDetails;
  plan: Plan;
  children: ReactNode;
}) {
  const [message, setMessage] = useState<Message | null>(null);
  const [isBusy, start] = useTransition();
  const [asking, setAsking] = useState<"address" | "unpublish" | "delete" | null>(null);
  /** What was typed and isn't saved. */
  const [typedInfo, setTypedInfo] = useState<PageInfo | null>(null);
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<{ slug: string; reason: string } | null>(null);

  const shownInfo = typedInfo ?? info;
  const isInfoChanged = shownInfo.title !== info.title || shownInfo.description !== info.description;
  const shownSlug = typedSlug ?? slug ?? "";
  const check = useSlugCheck(siteId, shownSlug, slug);
  const slugRefusal = refusal?.slug === shownSlug ? refusal.reason : undefined;

  const isLive = publishedRevision !== null;
  const isChanged = publishedRevision !== revision || isInfoChanged;
  const say = (text: string) => setMessage({ text, canUndo: false });

  /** Runs one of the actions, and closes the question that led to it. */
  const run = (action: () => Promise<void>) =>
    start(async () => {
      try {
        await action();
      } catch (error) {
        // Going to another page is an error too.
        unstable_rethrow(error);
        reportError(error);
        say("That didn’t work. Check your connection, then try again.");
      }
      setAsking(null);
    });

  /** The revision with what was typed, or null after saying why it can't be saved. */
  async function storeInfo(): Promise<number | null> {
    if (!isInfoChanged) return revision;
    const result = await saveInfo(siteId, revision, shownInfo.title, shownInfo.description);
    if ("problem" in result) {
      say(result.problem);
      return null;
    }
    // Unless more was typed in the meantime.
    setTypedInfo((now) => (now === typedInfo ? null : now));
    return result.revision;
  }

  const publishing = usePublish({
    siteId,
    title: shownInfo.title,
    plan,
    publication: { slug, publishedRevision },
    prepare: storeInfo,
    onMessage: say,
  });

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {isChanged && (
          <Button className={offLook} disabled={isBusy || publishing.isPublishing} onClick={publishing.publish}>
            {publishing.isPublishing ? "Publishing…" : isLive ? "Publish changes" : "Publish"}
          </Button>
        )}
        {isLive && (
          <Button variant={isChanged ? "secondary" : "primary"} onClick={() => publishing.share(isChanged ? undefined : info.title)}>
            Share
          </Button>
        )}
        <ButtonLink href={`/editor/${siteId}`} variant="secondary">
          Edit the page
        </ButtonLink>
      </div>

      {children}

      <Part title="Address" note="Where people find your site.">
        {slug === null ? (
          <p className="text-soft">You choose it when you publish for the first time.</p>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (shownSlug !== slug && !check.problem) setAsking("address");
            }}
          >
            <SlugField
              id="address"
              slug={shownSlug}
              check={check}
              refusal={slugRefusal}
              onChange={(text) => {
                setTypedSlug(text);
                // It may be free by the time they come back to it.
                setRefusal(null);
              }}
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={isBusy || shownSlug === slug || check.problem !== null || slugRefusal !== undefined}
              className={`mt-3 ${offLook}`}
            >
              Change address
            </Button>
          </form>
        )}
      </Part>

      <Part title="Title and description" note="What search engines and shared links show.">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            run(async () => {
              const saved = await storeInfo();
              if (saved !== null) say(isLive ? "Saved. Publish to make it live." : "Saved.");
            });
          }}
        >
          <label htmlFor="title" className="text-sm font-medium">
            Title
          </label>
          <input
            id="title"
            type="text"
            maxLength={120}
            value={shownInfo.title}
            onChange={(event) => setTypedInfo({ ...shownInfo, title: event.target.value })}
            className={`${field} h-11`}
          />
          <label htmlFor="description" className="mt-5 block text-sm font-medium">
            Description
          </label>
          <textarea
            id="description"
            rows={3}
            maxLength={300}
            value={shownInfo.description}
            onChange={(event) => setTypedInfo({ ...shownInfo, description: event.target.value })}
            className={`${field} resize-y py-2.5`}
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={isBusy || !isInfoChanged || !shownInfo.title.trim()}
            className={`mt-3 ${offLook}`}
          >
            Save
          </Button>
        </form>
      </Part>

      {plan === "free" && (
        <Part title="Badge" note="On the Free plan, your page ends with a small “Made with Folio” link.">
          <Upgrade reason="badge" back={`views-${siteId}`}>
            Remove the badge
          </Upgrade>
        </Part>
      )}
      {isLive && (
        <Part title="Unpublish" note="Takes the site off the web. You keep the page and its address.">
          <Button variant="secondary" disabled={isBusy} onClick={() => setAsking("unpublish")}>
            Unpublish
          </Button>
        </Part>
      )}
      <Part title="Delete" note="Deletes the page, its images and its address for good.">
        <Button variant="secondary" disabled={isBusy} onClick={() => setAsking("delete")}>
          Delete this site
        </Button>
      </Part>

      {asking === "address" && slug !== null && (
        <Confirm
          title="Change the address?"
          action="Change address"
          isBusy={isBusy}
          onClose={() => setAsking(null)}
          onConfirm={() =>
            run(async () => {
              const problem = await saveAddress(siteId, shownSlug);
              if (problem) return setRefusal({ slug: shownSlug, reason: problem });
              setTypedSlug(null);
              say("Your address has changed.");
            })
          }
        >
          <span className="ph-no-capture break-words">
            {siteUrl(slug)} stops working right away, also where you’ve shared it. Someone else could take it.
          </span>
        </Confirm>
      )}
      {asking === "unpublish" && (
        <Confirm
          title="Unpublish this site?"
          action="Unpublish"
          isBusy={isBusy}
          onClose={() => setAsking(null)}
          onConfirm={() =>
            run(async () => {
              const problem = await unpublish(siteId);
              say(problem ?? "Your site is off the web.");
            })
          }
        >
          People who open the link will see that there’s nothing there. You can publish again at any time.
        </Confirm>
      )}
      {asking === "delete" && (
        <Confirm
          title="Delete this site?"
          action="Delete for good"
          isBusy={isBusy}
          onClose={() => setAsking(null)}
          onConfirm={() =>
            run(async () => {
              const problem = await remove(siteId);
              if (problem) say(problem);
            })
          }
        >
          The page, its images and its address are gone for good. This can’t be undone.
        </Confirm>
      )}
      {publishing.dialogs}
      <Toast message={message} onUndo={() => {}} onClose={() => setMessage(null)} />
    </>
  );
}

function Part({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="mt-10 grid gap-x-10 gap-y-5 border-t border-line pt-8 desk:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-heading">{title}</h2>
        <p className="mt-1.5 text-sm text-pretty text-soft">{note}</p>
      </div>
      <div className="max-w-lg min-w-0">{children}</div>
    </section>
  );
}
