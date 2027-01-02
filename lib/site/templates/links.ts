import { createSite } from "../change";

/*
 * One perforated sheet of paper on a dark table, with prints to flip through. The sheet is drawn in
 * slices, one for each section, and only the first and last have the torn edge.
 */

const micro = "font-ibm-plex-mono text-[0.6875rem] leading-normal tracking-[0.04em] uppercase sm:tracking-[0.07em]";
const sides = "px-[3vw] md:px-[4vw]";
const column = "mx-auto max-w-[1080px]";
/** The table, and the sheet's shadow on it. That is taller than its slice, so it runs on evenly. */
const table = `<div aria-hidden="true" class="absolute inset-0 -z-10 overflow-hidden bg-[color-mix(in_oklab,var(--color-ink)_87%,black)] bg-[linear-gradient(#ffe9a408_1px,transparent_1px),linear-gradient(90deg,#ffe9a408_1px,transparent_1px)] bg-size-[32px_32px] bg-fixed ${sides}"><div class="relative h-full ${column}"><div class="absolute inset-x-0 -inset-y-24 shadow-[0_0_80px_#0005]"></div></div></div>`;
const edge =
  "absolute inset-x-0 h-2.5 bg-[radial-gradient(circle_at_50%_0,transparent_4px,var(--color-page)_4.5px)] bg-size-[16px_10px]";
const underlined = "transition-colors hover:text-accent";

/**
 * Table and paper both reach over their neighbors, or thin lines would show in between. By a few
 * pixels, since the editor and the cards show the page smaller than it is.
 */
const slice = (inside: string, { outer = "", inner = "", tear = "" } = {}) => `
<div class="relative isolate -mb-1 font-medium ${sides} ${outer}">
  ${table}
  <div class="relative -top-1 bg-page px-[clamp(20px,4vw,58px)] ${column} ${inner}">
    ${tear}${inside}
  </div>
</div>`;

const print = (src: string, alt: string, caption: string, look: string) => `
        <figure class="absolute top-[3%] left-[11%] flex h-[91%] w-[72%] flex-col bg-[#fff] p-[2.4%] text-[#163b31] shadow-[0_4px_9px_#29140430,0_17px_35px_#331d0c20] transition-[rotate,opacity,visibility] duration-600 ${look}">
          <img src="/samples/${src}.webp" alt="${alt}" class="min-h-0 w-full flex-1 object-cover">
          <figcaption class="pt-[2.4%] text-center font-ibm-plex-mono text-[clamp(9px,1vw,12px)]">${caption}</figcaption>
        </figure>`;
/** A print that isn't on top lies a little further round, and can't be clicked or read out. */
const shown = (mark: string) =>
  `invisible -rotate-7 opacity-0 pointer-events-none group-has-[.${mark}[open]]/album:visible group-has-[.${mark}[open]]/album:-rotate-4 group-has-[.${mark}[open]]/album:opacity-100 group-has-[.${mark}[open]]/album:pointer-events-auto`;

const pick = (mark: string, number: string, title: string, look: string) => `
        <details name="prints" class="${mark} group/pick">
          <summary title="${title}" class="grid size-10 list-none place-items-center rounded-full border border-ink/45 font-ibm-plex-mono text-xs transition duration-250 hover:-translate-y-[3px] [&::-webkit-details-marker]:hidden ${look}"><span>${number}</span></summary>
        </details>`;

const row =
  "flex items-center justify-between gap-3.5 border-b border-dashed border-ink/40 py-[18px] text-[clamp(18px,2vw,26px)] leading-tight tracking-[-0.04em] transition-[padding,color] duration-250 hover:pl-2 hover:text-accent";
const link = (words: string, subject: string) => `
    <a href="mailto:mira@example.com?subject=${encodeURIComponent(subject)}" class="${row}">${words} <span aria-hidden="true" class="text-2xl text-accent">↗</span></a>`;

export const links = createSite({
  theme: {
    colors: { paper: "#f7f3df", ink: "#163b31", accent: "#bd401b" },
    fonts: "warm",
    corners: "sharp",
    mode: "light",
  },
  info: {
    title: "Mira Sen, field notes",
    description: "Links, prints and a field journal from Mira Sen, travel photographer and writer.",
  },
  sections: [
    {
      name: "Intro",
      html: slice(
        `
    <header class="flex items-center justify-between gap-4 border-b border-ink/25 py-3 md:py-[17px]">
      <p class="font-heading text-xl font-[750] tracking-[-0.065em] md:text-2xl">Field Notes<span aria-hidden="true" class="text-accent">✳</span></p>
      <nav aria-label="Main" class="flex gap-[clamp(14px,3vw,42px)] ${micro}">
        <a href="#links" class="py-3 ${underlined}">Links</a>
        <a href="#contact" class="py-3 ${underlined}">Contact</a>
      </nav>
    </header>
    <div class="grid items-center gap-[26px] py-7 md:grid-cols-2 md:gap-5 md:pt-[55px] md:pb-11">
      <div>
        <small class="font-semibold text-accent ${micro}">Travel photographer &amp; writer</small>
        <h1 class="mt-2.5 mb-3 text-[14vw] leading-[0.92] font-[620] tracking-[-0.075em] md:mt-3.5 md:mb-[22px] md:text-[clamp(65px,8.5vw,110px)]">Mira <em class="font-[420] md:block">Sen</em></h1>
        <p class="max-w-[340px] text-[15px] md:text-[17px]">I take the slow road with a 35mm camera. Here’s my journal, my camera bag and a few frames from the last roll.</p>
      </div>
      <div role="group" aria-label="Choose a print" class="group/album mx-auto w-full max-w-[365px] md:max-w-none">
      <div class="relative isolate aspect-[1.5] md:aspect-[1.31]">
        <img src="/samples/green-hills.webp" alt="" class="absolute top-[4%] left-[15%] h-[93%] w-[71%] rotate-10 border-[9px] border-[#fff] object-cover shadow-[0_4px_16px_#0002]">${print("boathouse", "A lakeside boathouse under mountain peaks", "First light · 06:12", "-rotate-4 group-has-[:is(.second,.third)[open]]/album:invisible group-has-[:is(.second,.third)[open]]/album:-rotate-7 group-has-[:is(.second,.third)[open]]/album:pointer-events-none group-has-[:is(.second,.third)[open]]/album:opacity-0")}${print("red-rock-road", "Road between red sandstone cliffs", "Red rock road · 16:48", shown("second"))}${print("mountain-pines", "Pines overlooking a mountain valley", "Beyond the pines · 11:40", shown("third"))}
        <div aria-hidden="true" class="pointer-events-none absolute -top-[1%] left-[35%] h-[10%] w-[28%] rotate-4 bg-[#d6b77fbf] [clip-path:polygon(0_0,100%_0,97%_30%,100%_55%,97%_80%,100%_100%,0_100%,3%_65%,0_40%,3%_15%)]"></div>
      </div>
      <div class="mt-4 flex items-center justify-center gap-2.5 md:mt-2.5">
        <small class="font-semibold text-accent ${micro}">View prints</small>${pick("first", "01", "Print 1", "bg-ink text-page group-has-[:is(.second,.third)[open]]/album:bg-transparent group-has-[:is(.second,.third)[open]]/album:text-ink")}${pick("second", "02", "Print 2", "group-open/pick:bg-ink group-open/pick:text-page")}${pick("third", "03", "Print 3", "group-open/pick:bg-ink group-open/pick:text-page")}
      </div>
      </div>
    </div>`,
        { outer: "pt-[22px] md:pt-[5vh]", tear: `<div aria-hidden="true" class="${edge} -top-[9px]"></div>` },
      ),
    },
    {
      name: "Latest",
      html: slice(`
    <a href="#journal" class="group/latest relative isolate flex min-h-[175px] items-end justify-between gap-3 overflow-hidden p-4 text-[#fff] focus-visible:outline-offset-2 md:min-h-[210px] md:p-7">
      <img src="/samples/green-hills.webp" alt="A narrow road winding through green hills at sunrise" class="absolute inset-0 -z-20 size-full object-cover">
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(0deg,#071d18e8,transparent_95%)]"></div>
      <div>
        <small class="${micro}">Latest dispatch / Scotland</small>
        <h2 class="mt-2 text-[clamp(32px,4vw,58px)] leading-none tracking-[-0.055em]">The long way to Skye</h2>
      </div>
      <span aria-hidden="true" class="grid size-[38px] shrink-0 place-items-center rounded-full bg-[#ffdb64] text-[25px] leading-none text-[#163b31] transition duration-350 group-hover/latest:-rotate-35 md:size-[50px]">↓</span>
    </a>`),
    },
    {
      name: "Links",
      html: slice(
        `
    <details class="group/bag">
      <summary class="${row} list-none after:text-2xl after:text-accent after:content-['+'] group-open/bag:after:content-['−'] [&::-webkit-details-marker]:hidden"><span>What’s in my camera bag?</span></summary>
      <p class="max-w-[620px] py-4 transition duration-350 md:text-[17px] starting:translate-y-4 starting:opacity-0">One 35mm body, a 40mm lens, two rolls of ISO 400 film and a yellow notebook. I keep a freezer bag in the side pocket for sudden rain.</p>
    </details>${link("Ask about a signed print", "Print enquiry")}${link("Book a shoot", "Photography assignment")}`,
        { inner: "pt-1.5 pb-9 md:pt-5" },
      ),
    },
    {
      name: "Journal",
      html: slice(
        `
    <div class="grid items-center gap-5 md:grid-cols-2 md:gap-[5%]">
      <img src="/samples/green-hills.webp" alt="Clouds breaking above the valley" loading="lazy" class="aspect-[1.22] w-full object-cover">
      <div>
        <small class="${micro}">Field journal / Skye</small>
        <h2 class="mt-3 mb-5 text-[clamp(34px,4.3vw,55px)] leading-none tracking-[-0.055em]">A break in the rain</h2>
        <p class="max-w-[340px]">We pulled over to wait out a shower. The cloud lifted just enough to draw a line of gold along the ridge. I took one frame. By the time I’d wound the film on, the road had gone grey again.</p>
        <a href="mailto:mira@example.com?subject=Skye" class="mt-5 inline-block border-b py-1 ${underlined}">Write back <span aria-hidden="true">↗</span></a>
      </div>
    </div>`,
        { inner: "pb-11 md:pt-6" },
      ),
    },
    {
      name: "Contact",
      html: slice(
        `
    <footer class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t py-4 ${micro}">
      <a href="mailto:mira@example.com" class="py-2 ${underlined}">mira@example.com <span aria-hidden="true">↗</span></a>
      <a href="#intro" class="py-2 ${underlined}">Back to prints <span aria-hidden="true">↑</span></a>
    </footer>`,
        { outer: "pb-[22px] md:pb-[5vh]", tear: `<div aria-hidden="true" class="${edge} -bottom-[9px] rotate-180"></div>` },
      ),
    },
  ],
});
