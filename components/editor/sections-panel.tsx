import { hiddenElements } from "@/lib/site/clean";
import { nextPosition, setElementHidden } from "@/lib/site/edit";
import type { Site } from "@/lib/site/types";
import type { Selected } from "./canvas-dom";
import type { Edit, SectionActions } from "./editor";
import { IconButton } from "./icon-button";

export function SectionsPanel({
  site,
  selected,
  edit,
  sections,
  onSelect,
}: {
  site: Site;
  selected: Selected | null;
  edit: Edit;
  sections: SectionActions;
  onSelect: (selected: Selected) => void;
}) {
  const hiddenItems = site.sections.flatMap((section) =>
    hiddenElements(section.html).map((item) => ({ ...item, section })),
  );

  /** Reordering the list can take focus away from the button that was pressed. */
  function move(button: HTMLElement, id: string, step: -1 | 1) {
    sections.move(id, step);
    requestAnimationFrame(() => button.focus());
  }

  return (
    // The names and hidden texts are the user's own words, so PostHog doesn't get them.
    <div className="ph-no-capture">
      <p className="p-4 pb-3 text-sm text-soft">Show, hide and reorder the parts of your page.</p>
      <ul className="border-t border-line">
        {site.sections.map(({ id, name, hidden }) => (
          <li
            key={id}
            className={`border-b border-line py-1 pr-2 pl-1.5 desk:flex desk:items-center ${
              selected?.kind === "section" && selected.id === id ? "bg-raised" : ""
            }`}
          >
            <button
              type="button"
              disabled={hidden}
              aria-label={hidden ? `${name}, hidden` : `Select ${name}`}
              onClick={() => onSelect({ kind: "section", id, reveal: true })}
              className={`min-h-11 min-w-0 flex-1 truncate rounded-control px-2.5 text-left text-sm font-medium max-desk:w-full desk:min-h-8 ${
                hidden ? "text-muted line-through" : ""
              }`}
            >
              {name}
            </button>
            <div className="flex desk:*:min-w-7">
              <IconButton
                icon={hidden ? "hide" : "eye"}
                label={hidden ? `Show ${name}` : `Hide ${name}`}
                onClick={() => sections.setHidden(id, !hidden)}
              />
              <IconButton
                icon="up"
                label={`Move ${name} up`}
                off={nextPosition(site, id, -1) === null}
                onClick={(event) => move(event.currentTarget, id, -1)}
              />
              <IconButton
                icon="down"
                label={`Move ${name} down`}
                off={nextPosition(site, id, 1) === null}
                onClick={(event) => move(event.currentTarget, id, 1)}
              />
              <IconButton icon="copy" label={`Duplicate ${name}`} onClick={() => sections.duplicate(id)} />
              <IconButton icon="trash" label={`Delete ${name}`} onClick={() => sections.remove(id)} />
            </div>
          </li>
        ))}
      </ul>
      {site.sections.length === 0 && (
        <p className="p-4 text-sm text-soft">No sections left. Undo brings back what you deleted.</p>
      )}
      {hiddenItems.length > 0 && (
        <>
          <h2 className="px-4 pt-6 pb-2 text-sm font-medium">Hidden items</h2>
          <ul className="border-t border-line">
            {hiddenItems.map(({ id, label, section }) => (
              <li key={id} className="flex items-center gap-2 border-b border-line py-1.5 pr-2 pl-4 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{label}</span>
                  <span className="block truncate text-muted">in {section.name}</span>
                </span>
                <IconButton
                  icon="eye"
                  label={`Show ${label}`}
                  onClick={() => {
                    edit("style", (now) => setElementHidden(now, id, false));
                    if (!section.hidden) onSelect({ kind: "element", id, reveal: true });
                  }}
                >
                  Show
                </IconButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
