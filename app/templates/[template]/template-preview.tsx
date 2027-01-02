"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { IconButton } from "@/components/editor/icon-button";
import { useLeaveToBuild } from "@/components/template-choice";
import { MAX_PROMPT, notSaved, tooLong } from "@/lib/saved-prompt";
import { templateList, type TemplateId } from "@/lib/site/templates/list";

const widths = { desktop: 1280, phone: 390 };

/** The design's page, and the form to start from it. */
export function TemplatePreview({ template, children }: { template: TemplateId; children: ReactNode }) {
  const { name, prompt: placeholder } = templateList[template];
  const { isLeaving, leave } = useLeaveToBuild("template");
  const [prompt, setPrompt] = useState("");
  const [problem, setProblem] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);

  function submit() {
    if (isLeaving) return;
    const text = prompt.trim();
    if (text.length > MAX_PROMPT) {
      setProblem(tooLong);
      box.current?.focus();
      return;
    }
    setProblem(leave({ prompt: text, template }) ? "" : notSaved);
  }

  return (
    <>
      <div className="desk:overflow-y-auto desk:pt-6">
        {children}
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="lit mt-6 rounded-card border border-line-strong bg-surface p-4 transition-colors focus-within:border-muted"
        >
          <label htmlFor="about-you" className="font-medium">
            Put your words in it
          </label>
          {/* ph-no-capture keeps what people type out of PostHog entirely. */}
          <textarea
            ref={box}
            id="about-you"
            value={prompt}
            onChange={(event) => {
              setPrompt(event.target.value);
              setProblem("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                submit();
              }
            }}
            aria-invalid={problem !== ""}
            aria-describedby="about-you-note"
            placeholder={`${placeholder}. Or paste your resume.`}
            className="ph-no-capture mt-2 block field-sizing-content max-h-64 min-h-24 w-full resize-none bg-transparent text-base leading-normal text-fg outline-none placeholder:text-muted"
          />
          <p id="about-you-note" role={problem ? "alert" : undefined} className="mt-2 mb-4 text-sm text-soft">
            {problem || "Leave it empty to get the design as it is and change it by hand."}
          </p>
          <Button type="submit" disabled={isLeaving} className="w-full disabled:opacity-60">
            {isLeaving ? "One moment…" : prompt.trim() ? "Build my site" : "Use it as it is"}
          </Button>
        </form>
      </div>
      <Frame src={`/templates/${template}/page`} name={name} />
    </>
  );
}

/** The page at the width of a desktop or a phone, made smaller to fit. On a phone it just fills the space. */
function Frame({ src, name }: { src: string; name: string }) {
  const [device, setDevice] = useState<keyof typeof widths>("desktop");
  const [space, setSpace] = useState({ width: 0, height: 0, isPhone: false });
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      // The same width as max-sm, which hides the buttons.
      setSpace({ width: contentRect.width, height: contentRect.height, isPhone: window.matchMedia("(width < 40rem)").matches }),
    );
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);

  const width = space.isPhone ? space.width : widths[device];
  const scale = Math.min(1, space.width / width || 1);
  return (
    <div className="flex min-w-0 flex-col desk:min-h-0">
      <div role="group" aria-label="Preview size" className="mb-3 flex justify-center gap-1 max-sm:hidden">
        <IconButton icon="desktop" label="Desktop" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} />
        <IconButton icon="phone" label="Phone" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} />
      </div>
      <div ref={stage} className="relative h-[75svh] desk:h-auto desk:min-h-0 desk:flex-1">
        <div
          className="lit absolute inset-y-0 left-1/2 -translate-x-1/2 overflow-hidden rounded-card border border-line bg-surface"
          style={{ width: width * scale }}
        >
          <iframe
            src={src}
            title={`${name}, the design`}
            sandbox="allow-same-origin"
            className="origin-top-left"
            style={{ width, height: space.height / scale, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </div>
  );
}
