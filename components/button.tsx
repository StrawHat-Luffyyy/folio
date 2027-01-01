import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition active:scale-[0.97] sm:px-5";

const variants = {
  primary:
    "border-solid bg-solid text-on-solid hover:border-solid-hover hover:bg-solid-hover",
  secondary: "border-line-strong bg-bg text-fg hover:border-muted hover:bg-raised",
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

/** Slides on when the button around it, marked `group`, is hovered. */
export function Arrow() {
  return (
    <span
      aria-hidden="true"
      className="transition-transform duration-300 ease-settle group-hover:translate-x-1"
    >
      →
    </span>
  );
}
