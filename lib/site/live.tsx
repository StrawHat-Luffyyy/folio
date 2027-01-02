import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ImageResponse } from "next/og";
import { ownerPlan, planTag } from "@/lib/billing/owner";
import { siteUrl } from "./address";
import { createSite } from "./change";
import { renderPage } from "./render";
import { getPublished } from "./store";
import type { Site } from "./types";

/*
 * What visitors get at /s/. Each page is made once and then kept until its owner changes what is live,
 * so a busy site costs no more than a quiet one.
 */

/** Everything kept for an address, also that nothing is there. */
export const addressTag = (slug: string) => `address:${slug}`;
/** Everything kept for a site, whatever its address is. */
export const siteTag = (siteId: string) => `site:${siteId}`;

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

/** What is live at an address. It tags and times whatever is being kept by the function calling it. */
async function look(slug: string) {
  cacheTag(addressTag(slug));
  const live = await getPublished(slug);
  // Anyone can make up addresses. What they get isn't worth keeping for long.
  if (!live) cacheLife("minutes");
  else {
    cacheTag(siteTag(live.id));
    cacheLife("max");
  }
  return live;
}

/**
 * The page at an address, or null if nothing is live there. It is kept once with the badge and once
 * without, so that the plan can be asked again without making the page again.
 */
export async function livePage(slug: string): Promise<string | null> {
  const ownerId = await ownerOf(slug);
  return ownerId && pageAt(slug, await hasBadge(ownerId));
}

async function ownerOf(slug: string): Promise<string | null> {
  "use cache";
  return (await look(slug))?.ownerId ?? null;
}

/**
 * Nothing tells us when a subscription ends, so Clerk is asked about once an hour. If it doesn't answer,
 * a page that may be paid for shows no badge, and we ask again soon.
 */
async function hasBadge(ownerId: string): Promise<boolean> {
  "use cache";
  cacheTag(planTag(ownerId));
  const plan = await ownerPlan(ownerId);
  if (plan) cacheLife("hours");
  else cacheLife("minutes");
  return plan === "free";
}

async function pageAt(slug: string, withBadge: boolean): Promise<string | null> {
  "use cache";
  const live = await look(slug);
  if (!live) return null;
  const url = siteUrl(slug);
  // Other sites keep this image for a long time, so each version needs an address of its own.
  return renderPage(live.site, {
    siteId: live.id,
    url,
    card: `${url}/card.png?v=${live.revision}`,
    badge: withBadge ? `${appUrl}/?utm_source=badge` : undefined,
  });
}

/** The image that goes with a shared link, as a PNG. */
export async function liveCard(slug: string): Promise<Uint8Array | null> {
  "use cache";
  const live = await look(slug);
  return live && new Uint8Array(await drawCard(live.site).arrayBuffer());
}

function drawCard({ info, theme }: Site): ImageResponse {
  const { paper, ink, accent } = theme.colors;
  const [back, front] = theme.mode === "dark" ? [ink, paper] : [paper, ink];
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: 80,
          background: back,
          color: front,
        }}
      >
        <div style={{ display: "flex", width: 120, height: 16, borderRadius: 8, background: accent }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "block",
              lineClamp: 3,
              fontSize: info.title.length > 40 ? 68 : 96,
              lineHeight: 1.08,
              letterSpacing: "-0.04em",
              wordBreak: "break-word",
            }}
          >
            {info.title}
          </div>
          {info.description && (
            <div
              style={{
                display: "block",
                lineClamp: 3,
                marginTop: 28,
                fontSize: 32,
                lineHeight: 1.4,
                opacity: 0.72,
                wordBreak: "break-word",
              }}
            >
              {info.description}
            </div>
          )}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

/** A Folio page too, so it loads none of the app. The colors are those of app/globals.css. */
const nothingHere = createSite({
  theme: {
    colors: { paper: "#ededee", ink: "#070708", accent: "#ffffff" },
    fonts: "modern",
    mode: "dark",
  },
  info: { title: "Page not found" },
  sections: [
    {
      name: "Not found",
      html: `<div class="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-5 px-5 py-20">
        <h1 class="text-4xl font-medium tracking-tight sm:text-6xl">There’s no site here</h1>
        <p class="opacity-70">The link may be old, or the address may have a typo.</p>
        <a href="${appUrl}/" class="mt-2 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-medium text-on-accent">Make your own with Folio</a>
      </div>`,
    },
  ],
}).site;

/** What an address without a live site shows. */
export const missingPage = () => renderPage(nothingHere);
