<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

# Folio

An AI site builder for one-page sites: portfolios, landing pages and link pages. A user describes what they need or pastes a resume, an AI agent designs and writes the page section by section, the user edits it by hand or by asking, and one click publishes it.

## Stack

- Next.js (App Router), TypeScript (strict), Tailwind
- Prisma ORM (current stable version) with Prisma Postgres
- Clerk for auth and billing
- PostHog for events, error tracking, session replay, LLM analytics, feature flags, experiments and surveys
- AI through the Vercel AI SDK. `lib/ai/models.ts` is the only file that knows the providers, and lists the models to try in order. The `strong` tier writes a page's brief, and the `fast` one its sections and the chat edits. `sketch` draws a first layout to look at until the brief is there. `lib/ai/generate.ts` turns to the next one when a model fails or takes too long, and leaves that one alone for a while. During development they are free ones, from Gemini's free tier and OpenRouter's `:free` models. Either can build a page without the other. Never add a paid fallback without asking. `AI_PROVIDER=sample` uses no AI at all, for work on everything around it.
- Vercel Blob for images, deployed on Vercel
- No UI component library, no editor library

## Working

- Use pnpm.
- Before you say a step is done, make sure lint, type checks, tests (`pnpm test`) and the build pass.

## Design

`docs/prototype/index.html` and `docs/prototype/editor.html` are the source of truth for copy, structure and interactions, and the editor's layout. Don't copy their colors, fonts or glow effects: the app has its own black, white and gray identity, and the landing page has its own layout.

The idea behind the identity is the exploded sheet. A folio is a leaf of paper, so a site is shown as layers of paper that lift apart and settle into a page.

- Colors, type sizes, corners and widths are tokens in `app/globals.css`. Typefaces load in `app/fonts.ts`. Use them through their classes, such as `bg-surface` and `text-soft`, and never hardcode a color.
- Geist is the only typeface for our own UI. Where a prototype uses italics for emphasis, use `text-soft`.
- No accent color. Depth comes from white light on obsidian: a lit top edge, a gray gradient, fine grain. No colored gradients, floating blobs or frosted glass.
- Motion shows that something was built, changed or answered, and always settles with `ease-settle`. Animate only transform and opacity where you can. Loops pause off screen and can be stopped. Reduced motion gets the finished state.
- Motion is CSS, scroll timelines and IntersectionObserver so far. Add a library only for something they can't do. Entrances below the fold are marked `data-arrive` and played once by `components/landing/arrivals.tsx`.
- The closing surface is drawn with plain WebGL 2 in `components/landing/leaves-surface.ts`, with `public/leaves.webp` as its still.
- The sample sites are in `components/landing/samples.tsx`. Reuse them wherever we show what Folio makes.
- Buttons, icons and the logo are in `components/`. Screens without a prototype reuse all of this. Never invent a new look.

## Product quality

Treat this as a real product with paying users, not a demo.

- The prototype sets the look, not the limits. If a screen or state is missing (loading, empty, error, success, 404, phone sizes), design it in the same style.
- Small touches that make it feel finished are your call: helpful empty states, clear error messages, confirmations before deleting, keyboard focus, sensible defaults.
- New features are not. If something outside the spec would help, suggest it and wait.
- At the end of each step, list in a line or two what you added that I didn't ask for.

## Sites

- A site is a list of sections (each with a name and its HTML), plus a theme and page info. Section HTML uses Tailwind classes and the theme's colors and fonts.
- Every change to a site is cleaned before it's saved: no scripts, event handlers, iframes or forms, and images only from our own storage. Normal links to other sites (GitHub, LinkedIn) are fine.
- The editor and the AI change a site through the same small set of functions. Nothing edits a site any other way. They are in `lib/site/change.ts`; `clean.ts` beside it is the filter and `render.ts` turns a site into a page. `templates/` beside it has the three designs people can start from, and `words.ts` swaps their texts without touching the design. `lib/ai/build.ts` runs the AI build, and `fill.ts` the one that fills a template. `lib/ai/edit.ts` asks for a chat edit, and the editor applies it with `lib/site/ask.ts`. `store.ts` loads and saves sites, and only ever for the user it is given. `image.ts` has what the browser and the server know about uploaded images, and `image-store.ts` makes a clean copy of each and puts it in Vercel Blob. `image-download.ts` gets one from a pasted address, and is the only code that asks an address a user chose. A new way past the filter gets a case in `attacks.test.ts`.
- Published sites live at `/s/their-name` and load no JavaScript except the view counter. Publishing copies the draft into `published`, and visitors only ever get that copy. `slug.ts` has the rules for addresses, `live.tsx` makes the page and its share image and keeps both until their tag is updated, and `counter.ts` is the script. Whatever changes what is live has to call `updateTag`.
- Views are read back with the PostHog endpoint `site_views_by_source`. Its query is in `lib/analytics/site-views.sql`, `stats.ts` beside it calls it, and `sources.ts` names where a visit came from.

## Plans

- `lib/billing/plan.ts` is the only file that knows the plan's key and what each plan includes. The signed-in user's plan comes from `has` in Clerk's `auth()`. `owner.ts` beside it asks Clerk's server, for the owner of a published page.
- Every AI request goes through `reserveRequest` in `lib/site/store.ts` before a model is called. It counts and reserves in one step, and a request that fails is given back.
- The paywall and the other billing parts are in `components/billing/`. `checkout-watch.tsx` notices Clerk's checkout opening, and `components/identity.tsx` that someone's plan changed.
- `live.tsx` keeps a page with and without the badge, and the owner's plan apart from it for about an hour. Whatever changes a plan has to update `planTag`.

## Rules (ask before changing these)

- Plans and limits come from Clerk, never from our database.
- All analytics events are defined in one typed file. Nothing sends an event by typing its name somewhere else.
- Published sites never load PostHog or Clerk. Our server sends each view to the app's own PostHog project as `site_viewed`, without a person, an IP or browser details. Only `lib/analytics/views.ts` sends it. Leave it out of charts that count all events.
- Every AI call is traced in PostHog.
- Never commit secrets. Keep `.env.example` up to date.
- Before using Clerk, PostHog or Prisma, read their installed skill or current docs. Don't rely on memory.

## Spec

 The spec and the build order are in  `docs/spec.md`. Before you start a step , read that step there.

<!-- posthog:setup:start -->
## PostHog

This folder sends data to PostHog project 857734 on https://us.posthog.com, set in `posthog.json`. Start PostHog tasks with these commands:

- Adding tracking for a new feature: `hog skills read instrument-product-analytics`
- Feature flags and experiments: `hog skills read instrument-feature-flags`, `hog skills read instrument-experiments`
- Debugging errors (error tracking): `hog skills read instrument-error-tracking`
- Logs, metrics, and tracing (APM): `hog skills read instrument-logs`, `hog skills read instrument-metrics`, `hog skills read instrument-tracing`
- Querying data from other tools (data warehouse): `hog skills read instrument-data-warehouse`
- Tracking how agents use an MCP server (MCP analytics): `hog skills read instrument-mcp-analytics`
- Checking metrics or answering product questions: pass the HogQL on stdin, as in `hog query run - < query.sql` (see `hog skills search query data` for how to write HogQL)
- Sending PostHog's browser requests through the app's own domain (reverse proxy): `hog skills read instrument-reverse-proxy`
- Anything else: `hog skills search <keywords>`
<!-- posthog:setup:end -->
