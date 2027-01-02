"use client";

import Link from "next/link";
import { templateIds, templateList } from "@/lib/site/templates/list";
import { Button } from "./button";
import { Icon } from "./icons";
import { useTemplateChoice } from "./template-choice";

/** The designs, each one the real page at a quarter of its size. */
export function TemplateCards({ className = "" }: { className?: string }) {
  const { chosen, choose } = useTemplateChoice();
  return (
    <ul className={`grid gap-x-6 gap-y-12 sm:grid-cols-2 desk:grid-cols-3 ${className}`}>
      {templateIds.map((id) => {
        const { category, name, about } = templateList[id];
        const isChosen = id === chosen;
        return (
          <li key={id} className="group flex min-w-0 flex-col">
            <div
              inert
              className={`lit relative aspect-[16/11] overflow-hidden rounded-card border bg-surface transition duration-500 ease-settle group-hover:-translate-y-1 ${
                isChosen ? "border-fg" : "border-line group-hover:border-line-strong"
              }`}
            >
              {/* Four times the card's size, so the page lays itself out for a desktop. */}
              <iframe
                src={`/templates/${id}/page`}
                title=""
                loading="lazy"
                scrolling="no"
                sandbox="allow-same-origin"
                className="absolute top-0 left-0 size-[400%] origin-top-left scale-25"
              />
            </div>
            <h3 className="mt-5 text-heading">{category}</h3>
            <p className="mt-1.5 mb-5 text-soft">{about}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              <Button
                variant="secondary"
                aria-pressed={isChosen}
                onClick={() => choose(isChosen ? null : id)}
              >
                {isChosen && <Icon name="check" />}
                {isChosen ? "Chosen" : "Use this design"}
                <span className="sr-only">: {name}</span>
              </Button>
              <Link
                href={`/templates/${id}`}
                className="inline-flex min-h-11 items-center rounded-full px-4 text-sm text-soft transition-colors hover:text-fg"
              >
                Preview
                <span className="sr-only"> {name}</span>
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
