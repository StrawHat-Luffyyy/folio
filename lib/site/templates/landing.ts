import { createSite } from "../change";

/*
 * Blocks of warm color and a coffee bag drawn in CSS. Two folds that share a name change the bag's
 * colors, words and price. The drawing and the green band keep their own colors in any theme.
 */

const micro = "font-ibm-plex-mono text-[0.6875rem] leading-normal tracking-[0.04em] uppercase sm:tracking-[0.07em]";
const pill =
  "inline-flex items-center rounded-full px-[25px] py-4 font-bold transition duration-250 hover:-translate-y-[3px]";
const logo = "font-heading text-[28px] leading-[0.9] font-black tracking-[-0.08em] md:text-4xl";
const label = "font-ibm-plex-mono text-[4cqw] tracking-[0.07em] uppercase";
/** What belongs to the first roast goes when the second one is open, and the other way round. */
const early = "group-has-[.slow[open]]/stage:hidden";
const slow = "hidden group-has-[.slow[open]]/stage:block";
const on = "bg-[#391d13] text-[#fff]";

const choice = (mark: string, name: string, look: string) => `
      <details name="roast" class="${mark} group/choice">
        <summary class="block list-none rounded-full px-3.5 py-2.5 text-sm font-bold focus-visible:outline-[#391d13] md:px-[18px] md:py-[11px] [&::-webkit-details-marker]:hidden ${look}"><span>${name}</span></summary>
      </details>`;

const roast = (src: string, alt: string, name: string, kind: string, taste: string, price: string) => `
    <article>
      <img src="/samples/${src}.webp" alt="${alt}" loading="lazy" class="aspect-[1.6] w-full rounded-theme object-cover">
      <h3 class="mt-[25px] mb-2.5 text-[clamp(32px,3vw,56px)] leading-none font-bold tracking-[-0.055em]">${name}</h3>
      <p>${kind}</p>
      <p class="mb-[18px]">${taste}</p>
      <a href="mailto:coffee@example.com?subject=${encodeURIComponent(name)}" class="inline-block border-b py-1 font-bold transition-colors hover:text-accent">Enquire about ${name} · ${price} <span aria-hidden="true">↗</span></a>
    </article>`;

export const landing = createSite({
  theme: {
    colors: { paper: "#fff3d5", ink: "#391d13", accent: "#ba371b" },
    fonts: "warm",
    corners: "round",
    mode: "light",
  },
  info: {
    title: "Daybreak, small-batch coffee from Bristol",
    description: "Whole beans roasted twice a week in Bristol. A chocolatey daily cup and a lighter, fruitier pour.",
  },
  sections: [
    {
      name: "Menu",
      html: `
<header class="mx-[4vw] flex items-center justify-between gap-4 py-3">
  <p class="${logo}">daybreak.</p>
  <nav aria-label="Main" class="flex gap-[clamp(14px,3vw,42px)] text-sm font-bold">
    <a href="#roasts" class="py-3 underline-offset-5 hover:underline">Roasts</a>
    <a href="#bundle" class="py-3 underline-offset-5 hover:underline">Bundle <span aria-hidden="true">↘</span></a>
  </nav>
</header>`,
    },
    {
      name: "Intro",
      html: `
<div class="mx-[3vw] grid overflow-hidden rounded-theme bg-[#ffda82] font-medium text-[#391d13] md:mx-[2vw] md:grid-cols-2">
  <div class="self-center px-[6vw] py-9 md:px-[4vw] md:py-[6vw]">
    <small class="${micro}">Small-batch coffee · Bristol, UK</small>
    <h1 class="my-[18px] text-[15vw] leading-[0.91] font-[720] tracking-[-0.078em] transition duration-700 md:my-[2vw] md:text-[7.9vw] starting:translate-y-4 starting:opacity-0">Give the<br>morning<br><em class="font-medium text-accent">a minute.</em></h1>
    <p class="mb-[18px] max-w-[370px] text-[clamp(16px,1.35vw,23px)] md:mb-[30px]">Whole beans roasted twice a week in Bristol. Pick a chocolatey daily cup or a lighter, fruitier pour.</p>
    <a href="#roasts" class="${pill} gap-[26px] bg-[#391d13] text-[#ffefc5] hover:bg-accent hover:text-on-accent">Find your roast <span aria-hidden="true">↓</span></a>
  </div>
  <div role="group" aria-label="Preview a version" class="group/stage relative isolate grid min-h-[100vw] place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_60%_28%,#ffb971,#f77c40_60%,#c74020)] [--bag:#ee4b20] [--label:#ffedac] has-[.slow[open]]:[--bag:#234d3d] has-[.slow[open]]:[--label:#ffe5bb] md:min-h-[49vw]">
    <div aria-hidden="true" class="absolute inset-0 -z-10 bg-[repeating-conic-gradient(from_20deg_at_51%_48%,#fff4c322_0deg_10deg,transparent_10deg_20deg)]"></div>
    <div class="@container relative mb-[12%] grid aspect-[0.715] w-[47%] rotate-9 place-items-center rounded-[2%_2%_5%_4%] bg-(--bag) bg-[linear-gradient(95deg,#0003,transparent_4%,#fff3_9%,transparent_21%,#ffffff15_68%,#0002_93%,#0004)] text-[#431c11] shadow-[1.2vw_1.7vw_2vw_#5c1e1350,3vw_4vw_5vw_#5c1e1340] transition duration-600 group-has-[.slow[open]]/stage:-rotate-8 md:mb-[6%] md:w-[46%]">
      <div aria-hidden="true" class="absolute top-[1%] h-[6%] w-full border-b-2 border-[#681c1233] bg-[repeating-linear-gradient(0deg,#0002_0_1px,#fff1_1px_3px)]"></div>
      <div aria-hidden="true" class="absolute bottom-[1%] h-[3%] w-full border-b-2 border-[#681c1233] bg-[repeating-linear-gradient(0deg,#0002_0_1px,#fff1_1px_3px)] opacity-65"></div>
      <div class="flex h-[72%] w-[85%] flex-col items-center justify-between rounded-[2%] bg-(--label) py-[8%] text-center shadow-[0_1px_2px_#0002]">
        <b class="font-heading text-[15cqw] leading-none font-black tracking-[-0.09em]">daybreak.</b>
        <small class="${label} ${early}">Colombia • Medium</small>
        <small class="${label} ${slow}">Ethiopia • Light</small>
        <div aria-hidden="true" class="aspect-square w-[46%] animate-[spin_40s_linear_infinite] rounded-full bg-[radial-gradient(circle,var(--bag)_0_39%,var(--label)_40%_46%,transparent_47%),repeating-conic-gradient(var(--bag)_0deg_8deg,transparent_8deg_15deg)]"></div>
        <strong class="font-heading text-[10cqw] leading-none font-bold tracking-[-0.06em] ${early}">Early Light</strong>
        <strong class="font-heading text-[10cqw] leading-none font-bold tracking-[-0.06em] ${slow}">Slow Sunday</strong>
        <small class="${label}">250g / Whole bean</small>
      </div>
    </div>
    <div class="absolute top-[12%] right-[13%] grid aspect-square w-[21%] rotate-12 place-items-center rounded-full bg-[#391d13] font-heading text-[6vw] font-extrabold text-[#fff2be] outline-2 -outline-offset-7 outline-[#ffe8aa] outline-dashed md:w-[19%] md:text-[3vw]">
      <p class="${early}">£12</p>
      <p class="${slow}">£14</p>
    </div>
    <div class="absolute bottom-[5%] flex rounded-full bg-[#fff4d7] p-[5px]">${choice("early", "Early Light", `${on} group-has-[.slow[open]]/stage:bg-transparent group-has-[.slow[open]]/stage:text-inherit`)}${choice("slow", "Slow Sunday", "group-open/choice:bg-[#391d13] group-open/choice:text-[#fff]")}
    </div>
  </div>
</div>`,
    },
    {
      name: "Details",
      html: `
<div class="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-b px-[2vw] py-6 md:justify-around ${micro}">
  <p>Roasted in Bristol</p>
  <span aria-hidden="true" class="font-bold text-accent">✳</span>
  <p>Ships Tuesdays &amp; Fridays</p>
  <span aria-hidden="true" class="font-bold text-accent max-md:hidden">✳</span>
  <p class="max-md:hidden">Whole bean · 250 g</p>
</div>`,
    },
    {
      name: "Roasts",
      html: `
<div class="px-[6vw] py-[50px] font-medium md:py-[6vw]">
  <h2 class="mb-6 text-[clamp(44px,6.4vw,120px)] leading-none font-[750] tracking-[-0.055em] md:mb-[3vw]">What’s in your cup?</h2>
  <div class="grid gap-8 md:grid-cols-2 md:gap-[4vw]">${roast("coffee-beans", "Glossy roasted coffee beans", "Early Light", "Colombia · Medium roast", "Milk chocolate, almond and a flash of orange. Try it with a splash of oat milk.", "£12")}${roast("filter-coffee", "Hand-brewed filter coffee", "Slow Sunday", "Ethiopia · Light roast", "Apricot and jasmine with a honey finish. Brew it through paper and drink it black.", "£14")}
  </div>
</div>`,
    },
    {
      name: "Bundle",
      html: `
<div class="grid items-center bg-[#234d3d] font-medium text-[#ffebbf] md:grid-cols-2">
  <img src="/samples/three-cups.webp" alt="Friends bringing three cups together" loading="lazy" class="h-[260px] w-full object-cover md:h-full md:max-h-[640px] md:min-h-[360px]">
  <div class="px-[6vw] py-[50px] md:py-[6vw]">
    <h2 class="mb-6 text-[clamp(44px,6.4vw,120px)] leading-none font-[750] tracking-[-0.055em] md:mb-[3vw]">Two bags.<br>One slow start.</h2>
    <p>Try both roasts for £24. Each tasting bundle comes with two 250 g bags and our favourite filter recipe.</p>
    <a href="mailto:coffee@example.com?subject=Tasting%20bundle" class="${pill} mt-[25px] gap-1 bg-[#ffda82] text-[#391d13] hover:bg-accent hover:text-on-accent focus-visible:outline-[#ffda82]">Ask for a bundle <span aria-hidden="true">↗</span></a>
  </div>
</div>`,
    },
    {
      name: "Footer",
      html: `
<footer class="mx-[4vw] flex flex-wrap items-center justify-between gap-4 py-4">
  <a href="#menu" class="py-2 ${logo}">daybreak.</a>
  <small class="${micro}">Bristol / 2027</small>
</footer>`,
    },
  ],
});
