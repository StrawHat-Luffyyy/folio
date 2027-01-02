import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

/** A small button in the editor. Without `children` the label shows as a tooltip only. */
export function IconButton({
  icon,
  label,
  off = false,
  onClick,
  className = "",
  children,
  ...props
}: {
  icon?: IconName;
  label: string;
  /** Nothing to do right now. It keeps focus, so pressing it again and again with a key works. */
  off?: boolean;
  children?: ReactNode;
} & Omit<ComponentProps<"button">, "aria-label" | "title" | "children">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={off || undefined}
      onClick={off ? undefined : onClick}
      className={`inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-control text-sm text-soft transition hover:bg-line hover:text-fg aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent aria-disabled:hover:text-soft aria-pressed:bg-line-strong aria-pressed:text-fg desk:h-8 desk:min-w-8 ${children ? "px-2.5" : ""} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** A few choices of which one is on. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-control bg-raised p-1">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className="min-h-11 flex-1 rounded-[0.4375rem] text-sm text-soft transition hover:text-fg aria-pressed:bg-line-strong aria-pressed:text-fg desk:min-h-8"
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** A part of a panel, with a line under it. */
export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line p-4">
      <h2 className="mb-3 flex justify-between text-sm font-medium">
        {title}
        {note && <span className="font-normal text-muted">{note}</span>}
      </h2>
      {children}
    </section>
  );
}
