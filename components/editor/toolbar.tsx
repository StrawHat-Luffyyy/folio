import { useRef, useState } from "react";
import {
  linkFromText,
  nextPosition,
  setAlign,
  setElementHidden,
  setImageText,
  setLink,
  textFromLink,
  toggleStyle,
  type Align,
  type ImageShape,
} from "@/lib/site/edit";
import { imageAddress, IMAGE_TYPES } from "@/lib/site/image";
import { isBoldPossible, textInfo } from "@/lib/site/text";
import type { Site } from "@/lib/site/types";
import type { Details, Selected } from "./canvas-dom";
import type { Edit, SectionActions } from "./editor";
import { IconButton } from "./icon-button";
import type { ImagePlace, ImageSource } from "./use-image-upload";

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
  isUploading,
  onImage,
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
  isUploading: boolean;
  onImage: (place: ImagePlace, source: ImageSource) => void;
}) {
  /** What takes the place of the buttons for a moment. */
  const [step, setStep] = useState<"link" | "describe" | "add" | "address" | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const done = () => {
    // What had the focus is about to go, and the keyboard would start over at the top of the page.
    bar.current?.focus();
    setStep(null);
  };
  const { kind, sectionId, bold, italic, designed, align, link, alt } = details;
  const { id } = selected;
  const font = kind === "text" ? textInfo(site, id)?.font : undefined;
  const canBeBold = bold || !font || isBoldPossible(font);
  const name = site.sections.find((section) => section.id === sectionId)?.name ?? "Section";

  return (
    <div
      ref={bar}
      role="toolbar"
      tabIndex={-1}
      aria-label={kind === "section" ? `${name} section` : kind === "image" ? "Image" : "Text"}
      className="lit pointer-events-auto flex outline-none max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-[0.8125rem] border border-line-strong bg-surface p-1.5 whitespace-nowrap shadow-[0_1rem_2.5rem_-0.75rem_var(--color-bg)] max-desk:shrink"
    >
      {step === "link" && link ? (
        <LinkField
          site={site}
          link={link.href}
          onClose={done}
          onSave={(href) => {
            edit("link", (now) => setLink(now, link.id, href));
            done();
          }}
        />
      ) : step === "describe" ? (
        <DescribeField
          alt={alt}
          onClose={done}
          onSave={(text) => {
            edit("image", (now) => setImageText(now, id, text));
            done();
          }}
        />
      ) : step === "address" ? (
        <AddressField
          isNew={kind === "section"}
          onClose={done}
          onSave={(address, shape) => {
            onImage(kind === "section" ? { section: id, shape } : { replace: id }, address);
            done();
          }}
        />
      ) : step === "add" ? (
        <>
          <span className="px-2 text-sm font-medium">Add image</span>
          <FileButton
            autoFocus
            label="Add a round photo"
            isUploading={isUploading}
            onFile={(file) => {
              onImage({ section: id, shape: "photo" }, file);
              done();
            }}
          >
            Photo
          </FileButton>
          <FileButton
            label="Add a wide image"
            isUploading={isUploading}
            onFile={(file) => {
              onImage({ section: id, shape: "wide" }, file);
              done();
            }}
          >
            Wide
          </FileButton>
          <IconButton label="Add an image from a web address" onClick={() => setStep("address")}>
            From URL
          </IconButton>
          <IconButton icon="close" label="Cancel" onClick={done} />
        </>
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
          <IconButton icon="image" label="Add an image" off={isUploading} onClick={() => setStep("add")}>
            {isUploading ? "Uploading…" : "Add image"}
          </IconButton>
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
          {kind === "image" && (
            <>
              <FileButton icon="image" label="Replace this image" isUploading={isUploading} onFile={(file) => onImage({ replace: id }, file)}>
                Replace
              </FileButton>
              <IconButton label="Replace with an image from a web address" off={isUploading} onClick={() => setStep("address")}>
                From URL
              </IconButton>
              <IconButton icon="pencil" label="Describe this image for people who can’t see it" onClick={() => setStep("describe")}>
                Describe
              </IconButton>
            </>
          )}
          {link && (
            <IconButton icon="link" label="Change link" onClick={() => setStep("link")}>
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

/** Opens the computer's own window for choosing an image. */
function FileButton({
  isUploading,
  onFile,
  children,
  ...button
}: {
  icon?: "image";
  label: string;
  autoFocus?: boolean;
  isUploading: boolean;
  onFile: (file: File) => void;
  children: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <IconButton {...button} off={isUploading} onClick={() => input.current?.click()}>
        {isUploading ? "Uploading…" : children}
      </IconButton>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES}
        aria-label={button.label}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that choosing the same file again counts as a change.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/** Takes the address of an image on the web. A new image also needs a shape. */
function AddressField({
  isNew,
  onSave,
  onClose,
}: {
  isNew: boolean;
  onSave: (address: string, shape: ImageShape) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const save = (shape: ImageShape) => {
    const address = imageAddress(text);
    if (address) onSave(address, shape);
    else setWrong(true);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save("wide");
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
        aria-label="Image address"
        aria-invalid={wrong}
        aria-describedby={wrong ? "address-problem" : undefined}
        placeholder="Paste an image URL"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setWrong(false);
        }}
        className="ph-no-capture h-11 w-60 min-w-0 flex-1 rounded-control border border-line-strong bg-bg px-3 text-base placeholder:text-muted desk:h-8 desk:text-sm"
      />
      {isNew ? (
        <>
          <IconButton label="Add as a round photo" onClick={() => save("photo")}>
            Photo
          </IconButton>
          <IconButton type="submit" label="Add as a wide image">
            Wide
          </IconButton>
        </>
      ) : (
        <IconButton type="submit" icon="check" label="Replace the image" className="text-fg" />
      )}
      <IconButton icon="close" label="Cancel" onClick={onClose} />
      {wrong && (
        <p id="address-problem" role="alert" className="w-0 min-w-full whitespace-normal px-2 pb-1 text-sm text-fg">
          Use the address of an image, such as example.com/photo.jpg.
        </p>
      )}
    </form>
  );
}

function DescribeField({ alt, onSave, onClose }: { alt: string; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(alt);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(text);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
      className="flex min-w-0 items-center gap-1"
    >
      <input
        autoFocus
        type="text"
        maxLength={300}
        aria-label="What the image shows"
        placeholder="What the image shows"
        value={text}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setText(event.target.value)}
        className="ph-no-capture h-11 w-60 min-w-0 flex-1 rounded-control border border-line-strong bg-bg px-3 text-base placeholder:text-muted desk:h-8 desk:text-sm"
      />
      <IconButton type="submit" icon="check" label="Save description" className="text-fg" />
      <IconButton icon="close" label="Cancel" onClick={onClose} />
    </form>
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
