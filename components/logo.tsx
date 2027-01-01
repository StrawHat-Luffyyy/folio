import Link from "next/link";
import type { ComponentProps } from "react";

/** Goes to the homepage, unless it's given another `href`. */
export function Logo(props: Partial<ComponentProps<typeof Link>>) {
  return (
    <Link
      href="/"
      {...props}
      className="inline-flex min-h-11 items-center gap-2.5 rounded-control text-xl text-fg font-semibold tracking-tight"
    >
      <svg viewBox="0 0 22 22" className="size-5.5" aria-hidden="true">
        <rect width="22" height="22" rx="6.5" className="fill-solid" />
        <circle cx="14.5" cy="7.5" r="3.5" className="fill-on-solid" />
      </svg>
      Folio
    </Link>
  );
}
