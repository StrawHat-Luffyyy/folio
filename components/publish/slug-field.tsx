import { useEffect, useState } from "react";
import { checkSlug } from "@/app/editor/[siteId]/actions";
import { addressStart } from "@/lib/site/address";
import { MAX_SLUG, slugProblem, typedSlug } from "@/lib/site/slug";

type Answer = { slug: string; problem: string | null };

/**
 * What is known about a name while it is being typed. Without an answer from the server it can still
 * be sent, because publishing checks it again.
 */
export function useSlugCheck(siteId: string, slug: string, current: string | null = null) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const problem = slugProblem(slug);
  const needsAnswer = !problem && slug !== current;

  useEffect(() => {
    if (!needsAnswer) return;
    let isOld = false;
    const timer = setTimeout(async () => {
      const problem = await checkSlug(siteId, slug).catch(() => undefined);
      if (!isOld && problem !== undefined) setAnswer({ slug, problem });
    }, 350);
    return () => {
      isOld = true;
      clearTimeout(timer);
    };
  }, [siteId, slug, needsAnswer]);

  const known = needsAnswer && answer?.slug === slug ? answer : null;
  return { problem: problem ?? known?.problem ?? null, isFree: known !== null && !known.problem };
}

/** The name in a site's address. */
export function SlugField({
  id,
  slug,
  check: { problem, isFree },
  refusal,
  hasFocus = false,
  onChange,
}: {
  id: string;
  slug: string;
  check: ReturnType<typeof useSlugCheck>;
  /** What the server said when this very name was sent. */
  refusal?: string;
  /** A window that opens starts here. */
  hasFocus?: boolean;
  onChange: (slug: string) => void;
}) {
  const wrong = refusal || (slug ? problem : null);
  return (
    <div className="ph-no-capture">
      <label htmlFor={id} className="text-sm font-medium">
        Your address
      </label>
      <div className="mt-2 flex min-h-11 items-center rounded-control border border-line-strong bg-bg pl-3 transition-colors focus-within:border-muted">
        <span aria-hidden="true" className="min-w-0 shrink truncate text-muted">
          {addressStart}
        </span>
        <input
          id={id}
          type="text"
          data-focus={hasFocus || undefined}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_SLUG}
          placeholder="your-name"
          value={slug}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={`${id}-help`}
          onChange={(event) => onChange(typedSlug(event.target.value))}
          className="h-11 min-w-32 flex-1 rounded-r-control bg-transparent pr-3 text-base outline-none placeholder:text-muted"
        />
      </div>
      <p id={`${id}-help`} role="status" className={`mt-2 min-h-5 text-sm ${wrong || isFree ? "text-fg" : "text-muted"}`}>
        {wrong ?? (isFree ? "It’s available." : "3 to 30 letters, numbers or hyphens.")}
      </p>
    </div>
  );
}
