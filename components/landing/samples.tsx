import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import archesPhoto from "@/public/samples/arches.webp";
import ceramicsPhoto from "@/public/samples/ceramics.webp";
import cupPhoto from "@/public/samples/cup.webp";

/**
 * The sample sites, one for each example prompt. Sheets are 200 by 150 units and
 * phones 50 by 104. Inside them, spacing classes, type-* and round-* use those units.
 */
export type SiteId = "portfolio" | "landing" | "links";

export type Piece = {
  name: string;
  /** Left, top, width and height, in sheet units. */
  box: [number, number, number, number];
  /** Where it floats before the page comes together: sideways, down and up. */
  from: [number, number, number];
  body: ReactNode;
};

export type Site = {
  label: string;
  /** What the sample is, for people who can't see it. */
  description: string;
  prompt: string;
  tone: "paper" | "night" | "ash";
  pieces: Piece[];
  phone: ReactNode;
};

function Photo({ src, sizes, className = "" }: { src: StaticImageData; sizes: string; className?: string }) {
  return (
    <div className={`relative size-full overflow-hidden round-2 ${className}`}>
      <Image src={src} alt="" fill sizes={sizes} loading="eager" className="object-cover" />
    </div>
  );
}

const sheetPhoto = "(width >= 56.25rem) 32rem, 60vw";
const phonePhoto = "14rem";

const work = [
  ["Checkout rebuild", "2026"],
  ["Design system", "2025"],
  ["Search that feels instant", "2024"],
];
const toolkit = ["React", "TypeScript", "Next.js", "Design systems", "Accessibility"];
const recipe = [
  ["Coffee", "18 g"],
  ["Water", "300 g"],
  ["Time", "3:15"],
];
const links = ["Shop", "Instagram", "Markets this month"];

export const sites: Record<SiteId, Site> = {
  portfolio: {
    label: "Portfolio",
    description: "A portfolio for Maya Okafor, a frontend engineer",
    prompt:
      "Portfolio for a frontend engineer, 5 years, React and design systems. I want something clean and fast.",
    tone: "paper",
    pieces: [
      {
        name: "Menu",
        box: [8, 7, 184, 7],
        from: [-6, -16, 74],
        body: (
          <div className="flex h-full items-center justify-between type-4 font-medium">
            <span>Maya Okafor</span>
            <span className="flex gap-6">
              <span>Work</span>
              <span>About</span>
              <span>Contact</span>
            </span>
          </div>
        ),
      },
      {
        name: "Name",
        box: [8, 22, 104, 54],
        from: [-22, -8, 104],
        body: (
          <p className="type-28 leading-[0.92] font-medium tracking-[-0.06em]">
            Maya
            <br />
            Okafor
          </p>
        ),
      },
      {
        name: "Picture",
        box: [116, 22, 76, 66],
        from: [22, -14, 60],
        body: <Photo src={archesPhoto} sizes={sheetPhoto} />,
      },
      {
        name: "Introduction",
        box: [8, 83, 98, 26],
        from: [-26, 8, 46],
        body: (
          <p className="type-5 leading-[1.38] tracking-[-0.01em]">
            Frontend engineer with five years in React. I build fast, accessible
            interfaces for products people use every day.
          </p>
        ),
      },
      {
        name: "Skills",
        box: [8, 117, 98, 23],
        from: [-12, 24, 84],
        body: (
          <ul className="flex flex-wrap gap-2 type-4">
            {toolkit.map((skill) => (
              <li key={skill} className="rounded-full border border-current/35 px-3.5 py-1.5">
                {skill}
              </li>
            ))}
          </ul>
        ),
      },
      {
        name: "Work",
        box: [116, 98, 76, 42],
        from: [26, 18, 92],
        body: (
          <ul className="type-4.5">
            {work.map(([name, year]) => (
              <li key={name} className="flex h-13 items-center justify-between border-t border-current/25">
                <span className="font-medium">{name}</span>
                <span className="tabular-nums">{year}</span>
              </li>
            ))}
          </ul>
        ),
      },
    ],
    phone: (
      <div className="flex h-full flex-col bg-fg px-4 pt-9 pb-4 text-bg">
        <p className="type-11 leading-[0.92] font-medium tracking-[-0.06em]">
          Maya
          <br />
          Okafor
        </p>
        <p className="mt-3 type-2.75 leading-[1.4]">
          Frontend engineer with five years in React.
        </p>
        <div className="mt-4 h-28">
          <Photo src={archesPhoto} sizes={phonePhoto} />
        </div>
        <ul className="mt-auto type-2.75">
          {work.map(([name]) => (
            <li key={name} className="flex h-7 items-center border-t border-bg/25 font-medium">
              {name}
            </li>
          ))}
        </ul>
      </div>
    ),
  },

  landing: {
    label: "Landing page",
    description: "A landing page for Brew Log, a coffee recipe app",
    prompt:
      "Landing page for Brew Log, an app that saves your home coffee recipes. Launching next month on the App Store. Big type and high contrast.",
    tone: "night",
    pieces: [
      {
        name: "Picture",
        box: [72, 44, 128, 106],
        from: [20, 6, 30],
        body: (
          <div className="size-full mask-l-from-70% mask-t-from-70%">
            <Photo src={cupPhoto} sizes={sheetPhoto} className="brightness-90" />
          </div>
        ),
      },
      {
        name: "Menu",
        box: [8, 7, 184, 8],
        from: [6, -18, 66],
        body: (
          <div className="flex h-full items-center justify-between type-4">
            <span className="font-sample-wide font-extrabold">Brew Log</span>
            <span>Coming next month</span>
          </div>
        ),
      },
      {
        name: "Headline",
        box: [8, 23, 184, 40],
        from: [-20, -10, 108],
        body: (
          <p className="font-sample-wide type-17 leading-[1.06] font-extrabold tracking-[-0.055em]">
            Your best cup,
            <br />
            written down.
          </p>
        ),
      },
      {
        name: "Pitch",
        box: [8, 72, 62, 20],
        from: [-26, 4, 54],
        body: (
          <p className="type-4.5 leading-[1.4]">
            Brew Log keeps every coffee recipe you make at home, so a good one is never lost.
          </p>
        ),
      },
      {
        name: "Recipe",
        box: [8, 100, 70, 40],
        from: [-14, 24, 96],
        body: (
          <div className="flex h-full flex-col justify-between bg-fg p-4.5 text-bg round-2">
            <p className="type-4.5 font-semibold">Saturday pour-over</p>
            <dl className="flex justify-between">
              {recipe.map(([name, value]) => (
                <div key={name}>
                  <dt className="type-3.25">{name}</dt>
                  <dd className="font-sample-wide type-6 font-bold tracking-[-0.04em]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ),
      },
      {
        name: "App Store",
        box: [146, 124, 46, 16],
        from: [24, 22, 78],
        body: (
          <div className="grid h-full place-items-center rounded-full bg-fg type-4.5 font-semibold text-bg">
            Remind me
          </div>
        ),
      },
    ],
    phone: (
      <div className="relative flex h-full flex-col bg-bg px-4 pt-9 pb-4 text-fg">
        <p className="font-sample-wide type-2.5 font-extrabold">Brew Log</p>
        <p className="mt-3 font-sample-wide type-6 leading-[1.08] font-extrabold tracking-[-0.055em]">
          Your best cup, written down.
        </p>
        <div className="-mx-4 mt-3 h-36 mask-t-from-80% mask-b-from-80%">
          <Photo src={cupPhoto} sizes={phonePhoto} />
        </div>
        <div className="mt-auto flex justify-between bg-fg p-3 text-bg round-2">
          {recipe.map(([name, value]) => (
            <span key={name} className="grid">
              <span className="type-2">{name}</span>
              <span className="type-3 font-bold">{value}</span>
            </span>
          ))}
        </div>
        <p className="mt-2.5 rounded-full border border-fg/50 py-2 text-center type-2.75 font-semibold">
          Remind me
        </p>
      </div>
    ),
  },

  links: {
    label: "Link page",
    description: "A link page for Inês Tavares, a ceramics artist in Porto",
    prompt:
      "Link page for a ceramics artist in Porto: my shop, my Instagram and the markets I'm at this month.",
    tone: "ash",
    pieces: [
      {
        name: "Picture",
        box: [6, 6, 84, 138],
        from: [-24, 0, 40],
        body: <Photo src={ceramicsPhoto} sizes={sheetPhoto} />,
      },
      {
        name: "Name",
        box: [100, 10, 94, 44],
        from: [14, -18, 104],
        body: (
          <p className="font-sample-grotesque type-23 leading-[0.88] font-extrabold tracking-[-0.055em]">
            Inês
            <br />
            Tavares
          </p>
        ),
      },
      {
        name: "Bio",
        box: [100, 60, 90, 16],
        from: [24, -6, 62],
        body: (
          <p className="font-sample-grotesque type-5.5 leading-[1.35]">
            Stoneware for everyday tables, thrown and fired in Porto.
          </p>
        ),
      },
      ...links.map(
        (name, i): Piece => ({
          name,
          box: [100, 87 + i * 19.5, 94, 17],
          from: [20 + i * 4, 4 + i * 11, 54 + i * 24],
          body: (
            <div
              className={`flex h-full items-center justify-between px-6 font-sample-grotesque type-6 font-bold round-2 ${
                i === 0 ? "bg-bg text-fg" : "border border-bg/45"
              }`}
            >
              {name}
              <Icon name="chevron" className="size-5 -rotate-90" />
            </div>
          ),
        }),
      ),
    ],
    phone: (
      <div className="flex h-full flex-col gap-1.5 bg-soft px-3 pt-7 pb-3 font-sample-grotesque text-bg">
        <div className="min-h-0 flex-1">
          <Photo src={ceramicsPhoto} sizes={phonePhoto} />
        </div>
        <p className="my-1.5 type-7.5 leading-[0.9] font-extrabold tracking-[-0.05em]">
          Inês Tavares
        </p>
        {links.map((name, i) => (
          <p
            key={name}
            className={`flex h-8 items-center px-3 type-2.75 font-bold round-1.5 ${
              i === 0 ? "bg-bg text-fg" : "border border-bg/45"
            }`}
          >
            {name}
          </p>
        ))}
      </div>
    ),
  },
};

export const siteIds = Object.keys(sites) as SiteId[];

/** The sample closest to what someone is typing, or null if nothing points to one. */
export function guessSite(text: string): SiteId | null {
  const t = text.toLowerCase();
  if (/\blinks?\b|linktree|instagram|artist|musician|\bband\b/.test(t)) return "links";
  if (/landing|\bapp\b|product|launch|startup|waitlist|saas/.test(t)) return "landing";
  if (/portfolio|resume|\bcv\b|engineer|developer|designer|freelanc/.test(t)) return "portfolio";
  return null;
}
