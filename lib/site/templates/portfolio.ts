import { createSite } from "../change";

/*
 * Full-screen photographs behind a huge thin serif. Three folds that share a name switch them, so
 * opening one closes the others. With none open, the first photograph shows.
 */

const wrap = "px-[6vw] md:px-[4.4vw]";
const micro = "font-ibm-plex-mono text-[0.6875rem] leading-normal tracking-[0.04em] uppercase sm:tracking-[0.07em]";
const layer = "absolute inset-0 size-full object-cover grayscale";
/** The fine cut for large sizes loses its thin strokes over a photograph. */
const sturdy = "[font-variation-settings:'opsz'_28]";
/** A photograph that waits for its fold. The ones that don't show can't be clicked either. */
const waiting = `${layer} pointer-events-none opacity-0 transition-opacity duration-800`;
const caption = "gap-x-6 gap-y-1 transition duration-500 starting:translate-y-4 starting:opacity-0";

const pick = (mark: string, src: string, title: string, frame: string) => `
        <details name="photographs" class="${mark} group/pick">
          <summary title="${title}" class="block list-none transition duration-350 hover:-translate-y-1 focus-visible:outline-[#fff] [&::-webkit-details-marker]:hidden">
            <img src="/samples/${src}.webp" alt="${title}" class="h-[13vw] w-[22vw] object-cover outline-1 outline-offset-3 grayscale transition duration-350 hover:opacity-100 md:h-[clamp(48px,4.5vw,75px)] md:w-[clamp(60px,7vw,105px)] ${frame}">
          </summary>
        </details>`;
const first =
  "outline-[#fff] group-has-[:is(.second,.third)[open]]/hero:opacity-65 group-has-[:is(.second,.third)[open]]/hero:outline-transparent";
const other = "opacity-65 outline-transparent group-open/pick:opacity-100 group-open/pick:outline-[#fff]";

const work = (src: string, alt: string, shape: string, title: string, about: string, place = "") => `
    <figure class="${place}">
      <img src="/samples/${src}.webp" alt="${alt}" loading="lazy" class="${shape} w-full object-cover grayscale-85 transition duration-700 hover:grayscale-0">
      <figcaption class="flex items-center justify-between gap-4 pt-3.5">
        <b class="text-[clamp(18px,2vw,32px)] font-medium tracking-[-0.045em]">${title}</b>
        <small class="${micro}">${about}</small>
      </figcaption>
    </figure>`;

export const portfolio = createSite({
  theme: {
    colors: { paper: "#f1efe8", ink: "#171715", accent: "#ec542f" },
    fonts: "classic",
    corners: "sharp",
    mode: "light",
  },
  info: {
    title: "Elena Voss, architectural photography",
    description: "Photographs of buildings by Elena Voss, made with architects and editors across Europe.",
  },
  sections: [
    {
      name: "Gallery",
      html: `
<div class="group/hero relative isolate flex min-h-[max(540px,92svh)] flex-col justify-between overflow-hidden bg-[#222] pb-8 font-medium text-[#fff] ${wrap} md:min-h-[max(620px,94svh)]">
  <img src="/samples/concrete-facade.webp" alt="Projecting concrete facade" class="${layer}">
  <img src="/samples/glass-towers.webp" alt="Towers seen from street level" class="${waiting} group-has-[.second[open]]/hero:pointer-events-auto group-has-[.second[open]]/hero:opacity-100">
  <img src="/samples/quiet-room.webp" alt="Sunlit interior" class="${waiting} group-has-[.third[open]]/hero:pointer-events-auto group-has-[.third[open]]/hero:opacity-100">
  <div aria-hidden="true" class="pointer-events-none absolute inset-0 bg-[linear-gradient(#0007,transparent_32%,#0002_50%,#000c)]"></div>
  <header class="relative flex items-center justify-between gap-4 border-b border-[#fff]/45 py-4">
    <p class="${sturdy} font-heading text-[34px] leading-[1.2] tracking-[-0.13em]">EV</p>
    <nav aria-label="Main" class="flex gap-[clamp(14px,3vw,42px)] ${micro}">
      <a href="#work" class="py-3 underline-offset-5 hover:underline">Work</a>
      <a href="#profile" class="py-3 underline-offset-5 hover:underline">Profile</a>
      <a href="#contact" class="py-3 underline-offset-5 hover:underline">Contact</a>
    </nav>
  </header>
  <div class="relative mt-auto flex items-center justify-between gap-4 pt-10 pb-3 ${micro}">
    <p class="flex items-center gap-2.5"><span aria-hidden="true" class="size-2.5 rounded-full bg-accent"></span><span>Architectural photography</span></p>
    <p class="max-md:hidden">Copenhagen, Denmark</p>
  </div>
  <div class="relative">
    <h1 class="${sturdy} -ml-[0.045em] text-[26vw] leading-[0.96] tracking-[-0.083em] transition duration-1000 md:text-[min(17.7vw,27vh)] md:leading-[1.02] starting:translate-y-4 starting:opacity-0">Elena <i class="max-md:-mr-[5vw] max-md:ml-[17vw] max-md:block">Voss</i></h1>
    <div class="mt-7 flex flex-col items-start gap-[18px] border-t border-[#fff]/45 pt-[22px] md:flex-row md:items-center md:justify-between">
      <div class="${micro}">
        <p class="${caption} flex flex-wrap group-has-[:is(.second,.third)[open]]/hero:hidden"><span>01 / 03</span> <span>Concrete rhythm</span> <span>2026</span></p>
        <p class="${caption} hidden flex-wrap group-has-[.second[open]]/hero:flex"><span>02 / 03</span> <span>Glass and sky</span> <span>2025</span></p>
        <p class="${caption} hidden flex-wrap group-has-[.third[open]]/hero:flex"><span>03 / 03</span> <span>A quiet room</span> <span>2024</span></p>
      </div>
      <div role="group" aria-label="Photographs" class="flex gap-[9px]">${pick("first", "concrete-facade", "Photograph 1", first)}${pick("second", "glass-towers", "Photograph 2", other)}${pick("third", "quiet-room", "Photograph 3", other)}
      </div>
    </div>
  </div>
</div>`,
    },
    {
      name: "Work",
      html: `
<div class="py-16 font-medium ${wrap} md:py-[8vw]">
  <div class="flex items-center justify-between gap-4 border-b pb-6">
    <h2 class="${sturdy} text-[clamp(52px,8vw,140px)] leading-none tracking-[-0.055em]">Selected work</h2>
    <small class="max-md:hidden ${micro}">Archive / 2024–26</small>
  </div>
  <div class="mt-[30px] grid gap-[35px] md:mt-[5vw] md:grid-cols-[1.2fr_0.8fr] md:gap-[6vw]">${work("glass-towers", "Facades converging against the sky", "aspect-[4/5]", "Glass and sky", "Exteriors / 2025")}${work("quiet-room", "A light-filled living room", "aspect-square", "A quiet room", "Interiors / 2024", "ml-[10vw] md:mt-[13vw] md:ml-0")}
  </div>
</div>`,
    },
    {
      name: "Profile",
      html: `
<div class="grid gap-[35px] border-t py-16 font-medium ${wrap} md:grid-cols-[1fr_2fr] md:gap-[4vw] md:py-[8vw]">
  <small class="${micro}">EV / Profile</small>
  <div>
    <h2 class="${sturdy} text-[clamp(36px,5vw,92px)] leading-[1.1] tracking-[-0.055em]">I wait for the hour when a building casts its own portrait.</h2>
    <p class="mt-[30px] max-w-[480px]">I’m Elena, a Copenhagen-based photographer. I work with architects and editors across Europe, from the first location walk to the final set of prints.</p>
  </div>
</div>`,
    },
    {
      name: "Contact",
      html: `
<div class="bg-accent pt-[52px] font-medium text-on-accent ${wrap} md:pt-[7vw]">
  <small class="${micro}">Commissions &amp; print enquiries</small>
  <h2 class="${sturdy} mt-8 mb-[7vw] text-[clamp(24px,8.6vw,155px)] leading-none tracking-[-0.055em]"><a href="mailto:elena@example.com" class="decoration-[0.04em] underline-offset-[0.12em] hover:underline focus-visible:outline-current">elena@example.com <span aria-hidden="true">↗</span></a></h2>
  <footer class="flex flex-wrap items-center justify-between gap-4 border-t py-4 ${micro}">
    <p>Elena Voss © 2027</p>
    <a href="#gallery" class="py-2 underline-offset-5 hover:underline focus-visible:outline-current">Back to gallery <span aria-hidden="true">↑</span></a>
  </footer>
</div>`,
    },
  ],
});
