import type { ReactNode } from "react";

/** Drawn with lines. */
const outlined = {
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  send: <path d="M12 19V5M5 12l7-7 7 7" />,
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </>
  ),
  resume: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </>
  ),
  document: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5" />
    </>
  ),
  chat: <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />,
  pointer: <path d="M4 4l7 17 2.5-7.5L21 11z" />,
  layout: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  devices: (
    <>
      <rect x="2" y="4" width="15" height="11" rx="2" />
      <rect x="16" y="9" width="6" height="11" rx="1.5" />
      <path d="M6 19h7" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
    </>
  ),
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  code: <path d="M16 18l6-6-6-6M8 6l-6 6 6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  chevron: <path d="M6 9.5l6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  undo: <path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 010 11h-3" />,
};

/** Drawn as solid shapes. */
const filled = {
  github: <path d="M12 2a10 10 0 00-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.7.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 011-2.7 3.6 3.6 0 01.1-2.6s.8-.3 2.8 1a9.6 9.6 0 015 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.6a3.9 3.9 0 011 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0012 2z" />,
  linkedin: <path d="M4.5 3A1.5 1.5 0 003 4.5v15A1.5 1.5 0 004.5 21h15a1.5 1.5 0 001.5-1.5v-15A1.5 1.5 0 0019.5 3h-15zM8 10v7H5.8v-7H8zM6.9 6.3a1.3 1.3 0 110 2.6 1.3 1.3 0 010-2.6zM18.2 17h-2.2v-3.5c0-.9-.3-1.6-1.2-1.6-.7 0-1.1.5-1.2 1-.1.2-.1.4-.1.6V17h-2.2v-7h2.2v1c.3-.5.9-1.1 2-1.1 1.5 0 2.7 1 2.7 3.1V17z" />,
};

const paths: Record<string, ReactNode> = { ...outlined, ...filled };

export type IconName = keyof typeof outlined | keyof typeof filled;

/** Always decorative: the text or label next to it carries the meaning. */
export function Icon({
  name,
  className = "size-4",
}: {
  name: IconName;
  className?: string;
}) {
  const shape =
    name in filled
      ? { fill: "currentColor" }
      : {
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.75,
          strokeLinecap: "round" as const,
          strokeLinejoin: "round" as const,
        };
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...shape}
    >
      {paths[name]}
    </svg>
  );
}
