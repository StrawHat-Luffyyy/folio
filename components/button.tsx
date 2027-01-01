import Link from "next/link";
import type { ComponentProps } from "react";
import { Icon } from "./icons";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition duration-300 ease-settle active:scale-[0.97] sm:px-5";

const variants = {
  primary:
    "border-solid bg-solid text-on-solid hover:shadow-[0_0_0_0.3125rem_color-mix(in_srgb,var(--color-light)_16%,transparent)]",
  secondary: "lit border-line-strong bg-surface text-fg hover:border-muted hover:bg-raised",
};

type Look = { variant?: keyof typeof variants; className?: string };

const classes = ({ variant = "primary", className = "" }: Look) =>
  `${base} ${variants[variant]} ${className}`;

export function Button({
  variant,
  className,
  type = "button",
  ...props
}: Look & ComponentProps<"button">) {
  return (
    <button type={type} className={classes({ variant, className })} {...props} />
  );
}

export function ButtonLink({
  variant,
  className,
  ...props
}: Look & ComponentProps<typeof Link>) {
  return <Link className={classes({ variant, className })} {...props} />;
}

/** Leaves to the right and comes back in from the left when its button, marked `group`, is hovered. */
export function Arrow() {
  return (
    <span aria-hidden="true" className="relative -mr-0.5 block size-4 overflow-hidden">
      <Icon
        name="arrow"
        className="absolute inset-0 size-4 transition-transform duration-500 ease-settle group-hover:translate-x-full"
      />
      <Icon
        name="arrow"
        className="absolute inset-0 size-4 -translate-x-full transition-transform duration-500 ease-settle group-hover:translate-x-0"
      />
    </span>
  );
}
