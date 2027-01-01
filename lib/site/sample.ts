import { createSite } from "./change";

const wrap = "mx-auto max-w-6xl px-5 md:px-10";

const project = (name: string, year: string, about: string, tools: string) => `
  <li class="grid gap-x-10 gap-y-3 border-t border-line py-8 md:grid-cols-12 md:py-10">
    <h3 class="text-2xl font-medium tracking-tight md:col-span-5 md:text-3xl">${name}</h3>
    <div class="md:col-span-5">
      <p class="max-w-prose">${about}</p>
      <p class="mt-3 text-sm text-soft">${tools}</p>
    </div>
    <p class="text-soft tabular-nums md:col-span-2 md:text-right">${year}</p>
  </li>`;

const skill = (name: string) =>
  `<li class="rounded-full border border-line px-4 py-2">${name}</li>`;

export const sample = createSite({
  info: {
    title: "Maya Okafor, frontend engineer",
    description:
      "Frontend engineer with five years in React. Fast, accessible interfaces for products people use every day.",
  },
  sections: [
    {
      name: "Menu",
      html: `
<header class="${wrap} flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6">
  <p class="font-medium">Maya Okafor</p>
  <nav aria-label="Main" class="flex gap-6 text-soft">
    <a href="#work" class="py-2 transition-colors hover:text-ink">Work</a>
    <a href="#about" class="py-2 transition-colors hover:text-ink">About</a>
    <a href="#contact" class="py-2 transition-colors hover:text-ink">Contact</a>
  </nav>
</header>`,
    },
    {
      name: "Intro",
      html: `
<div class="${wrap} grid items-end gap-10 pt-10 pb-20 md:grid-cols-12 md:pt-16 md:pb-32">
  <div class="md:col-span-7">
    <h1 class="text-[clamp(4rem,12vw,9.5rem)] leading-[0.88] font-medium tracking-[-0.06em]">Maya<br>Okafor</h1>
    <p class="mt-8 max-w-md text-xl leading-snug">Frontend engineer with five years in React. I build fast, accessible interfaces for products people use every day.</p>
    <a href="mailto:maya@example.com" class="mt-8 inline-block rounded-theme bg-accent px-6 py-3 font-medium text-on-accent transition-opacity hover:opacity-85">Write to me</a>
  </div>
  <img src="/samples/arches.webp" alt="Sunlight falling through a row of arches" class="aspect-[4/5] w-full rounded-theme object-cover md:col-span-5">
</div>`,
    },
    {
      name: "Work",
      html: `
<div class="${wrap} py-16 md:py-24">
  <h2 class="mb-10 text-4xl font-medium tracking-tight md:text-5xl">Selected work</h2>
  <ul class="border-b border-line">
    ${project("Checkout rebuild", "2026", "One page instead of four, and it works with a keyboard from start to finish.", "React, TypeScript, Next.js")}
    ${project("Design system", "2025", "A shared set of components, with the writing and accessibility rules next to each one.", "React, design tokens")}
    ${project("Search that feels instant", "2024", "Results appear as you type and never jump around while the rest loads.", "React, TypeScript")}
  </ul>
</div>`,
    },
    {
      name: "About",
      html: `
<div class="bg-surface">
  <div class="${wrap} grid gap-x-10 gap-y-6 py-16 md:grid-cols-12 md:py-28">
    <h2 class="text-4xl font-medium tracking-tight md:col-span-5 md:text-5xl">About</h2>
    <div class="max-w-prose space-y-5 text-lg md:col-span-7">
      <p>I like the part of the job where a good idea meets a slow phone and a bad connection. That's where most interfaces fall apart, and where careful work shows.</p>
      <p>I work closely with designers, write things down, and test with a keyboard and a screen reader before I call anything done.</p>
    </div>
  </div>
</div>`,
    },
    {
      name: "Skills",
      html: `
<div class="${wrap} grid gap-x-10 gap-y-6 py-16 md:grid-cols-12 md:py-24">
  <h2 class="text-4xl font-medium tracking-tight md:col-span-5 md:text-5xl">Skills</h2>
  <ul class="flex flex-wrap content-start gap-3 md:col-span-7">
    ${["React", "TypeScript", "Next.js", "Design systems", "Accessibility"].map(skill).join("\n    ")}
  </ul>
</div>`,
    },
    {
      name: "Contact",
      html: `
<footer class="bg-accent text-on-accent">
  <div class="${wrap} py-16 md:py-28">
    <h2 class="text-4xl font-medium tracking-tight md:text-7xl">Have something to build?</h2>
    <p class="mt-8"><a href="mailto:maya@example.com" class="text-xl underline decoration-1 underline-offset-8 hover:decoration-2 md:text-3xl">maya@example.com</a></p>
    <p class="mt-16 flex gap-6">
      <a href="https://github.com/" class="py-2 underline-offset-4 hover:underline">GitHub</a>
      <a href="https://www.linkedin.com/" class="py-2 underline-offset-4 hover:underline">LinkedIn</a>
    </p>
  </div>
</footer>`,
    },
  ],
});

/** A hand-written portfolio for Maya Okafor, the made-up engineer from the landing page. */
export const samplePortfolio = sample.site;
