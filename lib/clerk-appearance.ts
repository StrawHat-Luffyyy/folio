import type { ClerkProvider } from "@clerk/nextjs";
import type { ComponentProps } from "react";

/** Dresses Clerk's components in the tokens from app/globals.css. */
export const clerkAppearance: ComponentProps<typeof ClerkProvider>["appearance"] = {
  // Ordered in globals.css, so Tailwind classes win over Clerk's own styles.
  cssLayerName: "clerk",
  variables: {
    colorBackground: "var(--color-surface)",
    colorForeground: "var(--color-fg)",
    colorMuted: "var(--color-raised)",
    colorMutedForeground: "var(--color-soft)",
    colorNeutral: "var(--color-fg)",
    colorBorder: "var(--color-line-strong)",
    colorInput: "var(--color-bg)",
    colorInputForeground: "var(--color-fg)",
    colorPrimary: "var(--color-solid)",
    colorPrimaryForeground: "var(--color-on-solid)",
    // Our own errors are white too, not red.
    colorDanger: "var(--color-fg)",
    colorRing: "var(--color-solid)",
    colorShadow: "var(--color-bg)",
    borderRadius: "var(--radius-control)",
    fontFamily: "var(--font-sans)",
    fontFamilyButtons: "var(--font-sans)",
    fontSize: "0.875rem",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full rounded-card border border-line shadow-none",
    headerTitle: "text-heading",
    userButtonPopoverCard: "border border-line-strong",
    formButtonPrimary: "min-h-11 rounded-full shadow-none",
    socialButtonsBlockButton: "min-h-11 border border-line-strong hover:border-muted",
    socialButtonsIconButton: "min-h-11 border border-line-strong hover:border-muted",
    formFieldInput: "min-h-11 border border-line-strong",
  },
};
