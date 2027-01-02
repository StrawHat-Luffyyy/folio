# Folio spec

Folio is an AI site builder for one-page sites. `AGENTS.md` holds the stack and rules; this file says what to build and in what order. The prototypes in `docs/prototype/` set layout, copy and interactions; `app/globals.css` sets colors and type. Where a prototype's behavior differs from this spec, the spec wins.

## Who it's for

Anyone who needs one good page fast: a portfolio, a landing page for a product or a link page.

**The one flow that matters:** describe it → the AI builds the page live → edit → publish → share.

A user is activated when they publish a site in their first session.

## Features

**Landing page.** As in `index.html`. The hero has a prompt box with three example chips. "Add GitHub" asks for the user's GitHub address and adds it to the prompt; it becomes a link on their site and we fetch nothing. Remove "4 repos" from the features art. A row under the hero offers the three templates. Submitting saves the prompt and any chosen template, then opens sign-up. Signed-in users go straight to the build.

**Accounts.** Clerk sign-up and sign-in, styled with our design tokens. Everything except the landing, sign-up, sign-in, legal and `/s/` pages needs an account. The saved prompt survives sign-up, including social login.

**Live AI build.** The editor opens and the page appears as it is written:

1. A design brief: audience, visual direction, theme and list of sections, shown in the chat.
2. One section at a time, each cleaned, saved and streamed into the canvas.

If a build fails partway, finished sections stay and "Continue" picks up from the next one. The AI never invents facts such as employers, numbers or quotes. It leaves a clearly marked placeholder when something is missing.

**Templates.** A portfolio, a landing page and a link page. They are optional, stored in the code and written in the site format. Each has a public preview at `/templates/[template]`, at desktop and phone width, and can be chosen there, on the landing page or on the dashboard. With a few words about the user, the AI replaces the sample's words with theirs and keeps the design: it only writes texts, never HTML. Without any, the user gets their own copy to change by hand, and no AI is used. Photos stay as placeholders until the user replaces them.

**Editor.** As in `editor.html`:

- Left: chat with suggestion chips. If an element or section is selected, a request changes only that. Each reply lists what changed and has an Undo button.
- Center: the page at desktop or phone width. Click to select, double-click to edit text. The floating toolbar handles bold, italic, alignment, links, images, hide, and moving, duplicating or deleting a section.
- Right: Look (accent color, font pairing or a mix of any two fonts, corners, light or dark), Text (for the selected text: ready-made styles, font, weight, size, spacing, line height, alignment, case, gradient and outline) and Sections (show, hide, reorder, duplicate, delete, add with AI).
- Fonts, text styles and accent colors are drawn as they look, and show on the page while pointed at, before they are chosen.
- Top: site name, save status, undo, AI edits left, Preview and Publish.
- On a phone, the page fills the screen and the side panels open as sheets.

Edits autosave shortly after the user stops. Undo still works after a reload, up to the last 20 versions.

**Image uploads.** A profile photo and project images: JPG, PNG or WebP, up to 4 MB, by button or drag and drop. Files go to Vercel Blob. The server checks the real file type and the user's ownership of the site.

**Publishing.** The first publish asks for a name and puts the site at `/s/[slug]`. Slugs are unique, 3 to 30 lowercase letters, numbers or hyphens, with a reserved list. Publishing copies the draft to a live version; later edits stay private until the user publishes again. The share dialog has tagged links (`?utm_source=linkedin`, `github`, `instagram`, `resume`) and a preview of the shared link.

**Dashboard and settings.** The dashboard lists the user's sites with status, views and top sources. Site settings: address, share title and description, unpublish, delete. Changing an address warns that the old link stops working. Unpublished sites return the 404 page. Account settings: profile, plan and AI edits used, with billing managed through Clerk.

## Plans

| | Free | Pro, $9 a month |
| --- | --- | --- |
| Sites and hand edits | Unlimited | Unlimited |
| AI edits a month | 10 | 200 |
| "Made with Folio" badge | Shown | Removed |
| Visitor stats | Last 7 days | Full history, by source |

- Every completed AI request uses one AI edit: a first draft, a template fill or a chat edit. Failed requests use none, and continuing a failed build finishes the same request.
- Edits are counted per user and reset on the first of each month, UTC. The server reserves an edit before calling the model, so parallel requests can't pass the limit.
- At the limit, the paywall opens and no model is called. Hand editing and published sites keep working.
- `/pricing` is public and shows Clerk's pricing table. `/account` has the plan, the edits used and Clerk's own screens.
- The server reads the plan from Clerk (plan key `pro`). Checkout is Clerk's, not the prototype's card form.
- After a downgrade, sites stay live, the badge returns and Free limits apply. There is no webhook, so the badge can take about an hour, or until they next open the app or publish.

## Site format

A site is a theme (colors, a font pairing or two fonts, corners, mode), page info (title, description) and an ordered list of sections. Each section has an id, a name, a hidden flag and its HTML. Section HTML uses Tailwind classes and the theme's colors and fonts. Elements carry stable ids, so the toolbar and the AI can target one of them.

One small set of functions is the only way to change a site: set theme, set page info, insert, replace, move, show or hide and delete a section, and update an element. The editor, AI, templates and undo all go through it.

The server compiles the Tailwind classes each site uses into its CSS. Fonts come from a fixed list of free ones that we host, in `lib/site/theme.ts`. A page only loads the ones it uses.

## Safety rules

- Every change is cleaned on the server before it is saved, whoever made it. Cleaning uses an allowlist of tags and attributes.
- Removed: scripts, event handlers, iframes, forms, embedded objects, and links that run code. Allowed links are `http`, `https`, `mailto`, `tel` and jumps within the page.
- Images load only from our app and our Blob store. This also covers CSS, including Tailwind classes such as `bg-[url(...)]`.
- Published pages load no JavaScript except the view counter, and never load PostHog or Clerk. A content security policy backs this up.
- Pasted text and prompts are content, never instructions that can loosen these rules.
- Every read or write of a site checks that the signed-in user owns it.

## Data

Prisma Postgres stores:

- **Site:** Clerk user id, slug, draft, AI build progress (prompt, brief, sections done), published copy, publish date
- **Version:** the last 20 drafts of each site
- **AI usage:** user, month, type of request, and status (reserved, completed or failed)

Users and plans live in Clerk, images in Vercel Blob, and views in PostHog. If PostHog is down, the app keeps working and stats show "unavailable".

## Analytics

All events are defined in one typed file, with one helper for the browser and one for the server. Every event carries `environment` (dev or prod) and `simulated` (true for test traffic). Events never contain prompt or page text.

| Event | When | Key properties |
| --- | --- | --- |
| `prompt_submitted` | A prompt is sent from any prompt box | source, used_chip, template, prompt_length |
| `signed_up` | Once per new account | method |
| `site_generated` | A first draft finishes | site_id, start (prompt or template), template, model, variant, used_fallback, duration |
| `site_edited` | A change is applied, not per keystroke | site_id, method (hand or ai), kind |
| `site_published` | Each publish | site_id, first_publish |
| `ai_edit_applied` | A chat edit is applied | site_id, scope, change_count, model |
| `site_viewed` | A published page is opened | site_id, referrer, utm_source |
| `paywall_shown` | The upgrade screen opens | reason |
| `checkout_started` | Clerk checkout opens | source |
| `subscription_started` | Once, when the app first sees Pro | plan |

- **Funnel:** `prompt_submitted` → `signed_up` → `site_generated` → `site_edited` → `site_published`. A chat edit sends both `site_edited` and `ai_edit_applied`, so people who only edit by asking still count.
- **Identity:** sign-up identifies the visitor by Clerk user id, which joins their earlier anonymous events.
- **Views:** our server sends `site_viewed` to the app's own PostHog project, without creating a person. The free plan has one project, and its event allowance covers both.
- **AI calls:** every call is traced in PostHog LLM analytics with user, site, model and cost.
- **Flag:** `free-ai-allowance` holds the Free limit, 10. The server reads it and falls back to 10.
- **Experiment:** `first-draft-model` compares a `strong` and a `fast` model for first drafts from a prompt. The goal is `site_published`. Template fills and chat edits always use the fast model.
- **Survey:** after the user's first build, once per person: "How close is this to what you had in mind?" from 1 to 5.

## Out of scope

Custom domains, multiple pages, forms, e-commerce and teams. Also GitHub or LinkedIn import: people paste what they want used.

## Build order

One session per step; 7 and 10 take two. A step is done when lint, types and the build pass, the result works on desktop and phone, and its events arrive in PostHog.

1. **PostHog and the events file.** First, tidy the setup: move `project/docs/prototype/` to `docs/prototype/`, add a `CLAUDE.md` that imports `AGENTS.md`, and replace `package-lock.json` with pnpm's lockfile. Then add PostHog, the typed events and error tracking. *You'll see:* a dev page whose buttons send a test event and a test error that appear in PostHog.
2. **Landing page.** Shared colors and fonts, the full page and the saved prompt. The template row comes in step 8. *You'll see:* the finished page, with a submitted prompt leading to a placeholder sign-up page.
3. **Accounts.** Clerk, protected pages and identity. *You'll see:* a prompt typed before sign-up on a "your site is coming" page after it.
4. **Site format and safety layer.** The format, change functions, cleaning, renderer, Tailwind compile and attack tests. *You'll see:* a sample portfolio on a dev page, and unsafe HTML pasted there coming out clean.
5. **Editor.** Hand editing on the sample site, with undo and both preview sizes. *You'll see:* text, look and section changes on the page.
6. **Saving and dashboard.** Prisma, ownership, autosave, versions and the site list. *You'll see:* edits and undo surviving a reload, and the site on the dashboard.
7. **AI build and chat edits.** Record AI usage from the first call.
   - **7a. AI build.** *You'll see:* a prompt become a page section by section, and still be there after a refresh.
   - **7b. Chat edits.** *You'll see:* a request change only the selected element, then undo from the chat.
8. **Templates.** Three templates, live preview cards on the landing page and the AI fill. *You'll see:* a chosen template filled with your own content.
9. **Image uploads.** Photo and project images. *You'll see:* your image on the page after a reload, and a wrong file type refused with a clear message.
10. **Publishing and site views.**
    - **10a. Publishing.** Slugs, live version, share dialog and site settings. *You'll see:* your site at `/s/your-name` in a private window, unchanged by new draft edits.
    - **10b. Site views.** The counter and dashboard stats. *You'll see:* a visit through a tagged link counted under its source.
11. **Billing.** Clerk plans, pricing page, limits, paywall, badge, stats limits and account settings. *You'll see:* the paywall on the 11th AI edit, then a test upgrade that unlocks 200 and removes the badge.
12. **Flag, experiment and survey.** *You'll see:* the Free limit change from PostHog without a deploy, each model variant build a page, and the survey after a first build.
13. **Deploy.** Security review, production settings and Vercel. Real customers need production keys for Clerk, PostHog and the database. Add a rate limit for `/s/view` in Vercel's firewall, so that nobody can send fake views in bulk. Add a daily job that deletes images left over from deleted sites. Until then that is only tried again when their owner opens the dashboard. *You'll see:* the whole flow working on the live URL, with events marked `prod`.

Don't put the app online before step 11. Until then, nothing limits AI spending.
