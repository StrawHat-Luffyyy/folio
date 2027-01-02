import { useState } from "react";
import {
  linkFromText,
  nextPosition,
  setAlign,
  setElementHidden,
  setLink,
  textFromLink,
  toggleStyle,
  type Align,
} from "@/lib/site/edit";
import { isBoldPossible, textInfo } from "@/lib/site/text";
import type { Site } from "@/lib/site/types";
import type { Details, Selected } from "./canvas-dom";
import type { Edit, SectionActions } from "./editor";
import { IconButton } from "./icon-button";

const aligns: [Align, string][] = [
  ["left", "Align left"],
  ["center", "Align center"],
  ["right", "Align right"],
];

const Gap = () => <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-line-strong" />;

/** What can be done with the selected text, image or section. */
export function Toolbar({
  site,
  selected,
  details,
  edit,
  sections,
  onSelect,
  onEditText,
  onStyle,
}: {
  site: Site;
  selected: Selected;
  details: Details;
  edit: Edit;
  sections: SectionActions;
  onSelect: (selected: Selected) => void;
  onEditText: () => void;
  /** Opens the panel with everything else about a text's style. */
  onStyle: () => void;
}) {
  const [linking, setLinking] = useState(false);
  const { kind, sectionId, bold, italic, designed, align, link } = details;
  const { id } = selected;
  const font = kind === "text" ? textInfo(site, id)?.font : undefined;
  const canBeBold = bold || !font || isBoldPossible(font);
  const name = site.sections.find((section) => section.id === sectionId)?.name ?? "Section";

  return (
    <div
      role="toolbar"
      aria-label={kind === "section" ? `${name} section` : kind === "image" ? "Image" : "Text"}
      className="lit pointer-events-auto flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-[0.8125rem] border border-line-strong bg-surface p-1.5 whitespace-nowrap shadow-[0_1rem_2.5rem_-0.75rem_var(--color-bg)] max-desk:shrink"
    >
      {linking && link ? (
        <LinkField
          site={site}
          link={link.href}
          onClose={() => setLinking(false)}
          onSave={(href) => {
            edit("link", (now) => setLink(now, link.id, href));
            setLinking(false);
          }}
        />
      ) : kind === "section" ? (
        <>
          <span className="max-w-40 truncate px-2 text-sm font-medium">{name}</span>
          <IconButton
            icon="up"
            label="Move up"
            off={nextPosition(site, id, -1, true) === null}
            onClick={() => sections.move(id, -1, true)}
          />
          <IconButton
            icon="down"
            label="Move down"
            off={nextPosition(site, id, 1, true) === null}
            onClick={() => sections.move(id, 1, true)}
          />
          <Gap />
          <IconButton icon="copy" label="Duplicate section" onClick={() => sections.duplicate(id)} />
          <IconButton icon="hide" label="Hide section" onClick={() => sections.setHidden(id, true)} />
          <IconButton icon="trash" label="Delete section" onClick={() => sections.remove(id)} />
        </>
      ) : (
        <>
          {kind === "text" && (
            <>
              <IconButton label="Font, size and effects" onClick={onStyle}>
                Style
              </IconButton>
              <Gap />
              <IconButton
                icon="bold"
                label={canBeBold ? "Bold" : `${font.family} has no bold`}
                off={!canBeBold}
                aria-pressed={bold}
                onClick={() => {
                  const asDesigned = designed().bold;
                  edit("style", (now) => toggleStyle(now, id, "bold", bold, asDesigned));
                }}
              />
              <IconButton
                icon="italic"
                label="Italic"
                aria-pressed={italic}
                onClick={() => {
                  const asDesigned = designed().italic;
                  edit("style", (now) => toggleStyle(now, id, "italic", italic, asDesigned));
                }}
              />
              <Gap />
              {align && (
                <>
                  {aligns.map(([side, label]) => (
                    <IconButton
                      key={side}
                      icon={side}
                      label={label}
                      aria-pressed={align === side}
                      onClick={() => align !== side && edit("style", (now) => setAlign(now, id, side))}
                    />
                  ))}
                  <Gap />
                </>
              )}
              <IconButton icon="pencil" label="Edit text" onClick={onEditText}>
                Edit
              </IconButton>
            </>
          )}
          {link && (
            <IconButton icon="link" label="Change link" onClick={() => setLinking(true)}>
              Link
            </IconButton>
          )}
          <IconButton
            icon="hide"
            label={kind === "image" ? "Hide image" : "Hide text"}
            onClick={() =>
              edit(
                "style",
                (now) => setElementHidden(now, id, true),
                "Hidden. Bring it back under Sections.",
              )
            }
          />
          <Gap />
          <IconButton label="Select the whole section" onClick={() => onSelect({ kind: "section", id: sectionId })}>
            Section
          </IconButton>
        </>
      )}
    </div>
  );
}

function LinkField({
  site,
  link,
  onSave,
  onClose,
}: {
  site: Site;
  link: string;
  onSave: (href: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(textFromLink(link));
  const [wrong, setWrong] = useState(false);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const href = linkFromText(text);
        if (href) onSave(href);
        else setWrong(true);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
      className="flex min-w-0 flex-wrap items-center gap-1"
    >
      <input
        autoFocus
        type="text"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        list="page-sections"
        aria-label="Link to"
        aria-invalid={wrong}
        aria-describedby={wrong ? "link-problem" : undefined}
        placeholder="maya.dev, an email or #work"
        value={text}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setText(event.target.value);
          setWrong(false);
        }}
        className="h-11 w-60 min-w-0 flex-1 rounded-control border border-line-strong bg-bg px-3 text-base placeholder:text-muted desk:h-8 desk:text-sm"
      />
      <datalist id="page-sections">
        {site.sections
          .filter(({ hidden }) => !hidden)
          .map(({ id, name }) => (
            <option key={id} value={`#${id}`}>
              {name}
            </option>
          ))}
      </datalist>
      <IconButton type="submit" icon="check" label="Save link" className="text-fg" />
      <IconButton icon="close" label="Cancel" onClick={onClose} />
      {wrong && (
        <p id="link-problem" role="alert" className="w-full px-2 pb-1 text-sm text-fg">
          Use a web address, an email or a section, such as #work.
        </p>
      )}
    </form>
  );
}
