import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { places, siteUrl, taggedUrl, type Place } from "@/lib/site/address";
import { CopyButton } from "./copy-button";

const field =
  "ph-no-capture h-11 w-full min-w-0 shrink-0 rounded-control border border-line-strong bg-bg px-3 text-base text-fg sm:flex-1 sm:text-sm";

/** Links to a live site: a plain one, and one for each place that tells its visits apart. */
export function ShareDialog({
  slug,
  title,
  revision,
  isNew,
  onClose,
}: {
  slug: string;
  /** The title that is live. Left out when the draft may have another one by now. */
  title?: string;
  /** What is live, so that the image is of that version. */
  revision: number;
  /** It went live a moment ago. */
  isNew: boolean;
  onClose: () => void;
}) {
  const [place, setPlace] = useState<Place | null>(null);
  const url = siteUrl(slug);
  const tagged = place && taggedUrl(slug, place);

  return (
    <Dialog
      hasClose
      title={isNew ? "Your site is live" : "Share your site"}
      onClose={onClose}
      className="w-[min(32rem,calc(100%-1.5rem))]"
    >
      <p className="mt-1 text-soft">
        {isNew
          ? "Anyone with the link can see it. Later edits stay private until you publish again."
          : "Anyone with the link can see it."}
      </p>
      <div className="mt-5 flex gap-2 max-sm:flex-col">
        <input readOnly aria-label="Your link" value={url} onFocus={(event) => event.target.select()} className={field} />
        <CopyButton text={url} />
      </div>
      <a
        href={url}
        target="_blank"
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-soft transition-colors hover:text-fg"
      >
        Open your site
        <Icon name="arrow" className="size-3.5 -rotate-45" />
      </a>

      <h3 className="mt-3 text-sm font-medium">Share it where people look</h3>
      <div role="group" aria-label="Where you’ll put the link" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(places) as Place[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === place}
            onClick={() => setPlace(id)}
            className="grid min-h-18 place-content-center justify-items-center gap-1.5 rounded-control border border-line bg-raised text-sm text-soft transition hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:text-fg"
          >
            <Icon name={id} />
            {places[id].name}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-3 text-sm text-soft">
        {place && tagged ? (
          <>
            <p>{places[place].tip}</p>
            <div className="mt-2 flex gap-2 max-sm:flex-col">
              <input
                readOnly
                aria-label={`Your link for ${places[place].name}`}
                value={tagged}
                onFocus={(event) => event.target.select()}
                className={field}
              />
              <CopyButton text={tagged} label="Copy" variant="secondary" />
            </div>
          </>
        ) : (
          <p>Pick one for a link of its own. Its visits are counted under that name.</p>
        )}
      </div>

      <h3 className="mt-6 text-sm font-medium">How your link looks when shared</h3>
      <div className="ph-no-capture mt-3 overflow-hidden rounded-control border border-line-strong bg-raised">
        {/* The image that other sites get, so it's the real one. next/image would only make it again. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/s/${slug}/card.png?v=${revision}`} alt="" width={1200} height={630} className="aspect-[1200/630] w-full bg-line" />
        <div className="px-4 py-3 text-sm">
          {title && <p className="truncate font-medium">{title}</p>}
          <p className="truncate text-muted">{new URL(url).host}</p>
        </div>
      </div>
    </Dialog>
  );
}
