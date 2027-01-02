import type { ClerkProvider } from "@clerk/nextjs";
import type { ComponentProps } from "react";
import { CHECKOUT_CLASS } from "./billing/plan";

type ClerkProps = ComponentProps<typeof ClerkProvider>;

// The same shape and states as components/button.tsx.
const pill = "min-h-11 rounded-full border text-sm font-medium transition duration-300 ease-settle active:scale-[0.97]";
const quietButton = `${pill} lit border-line-strong bg-surface text-fg hover:border-muted hover:bg-raised`;
const field =
  "border border-line-strong bg-bg shadow-none transition hover:border-muted focus:border-fg focus:shadow-none focus:outline-none focus:ring-4 focus:ring-fg/10 aria-invalid:border-fg";
const textLink =
  "rounded-sm font-medium text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg hover:decoration-fg";

/**
 * The sign-in and sign-up pages. The form sits straight on the page, without Clerk's card,
 * and each step (password, code, reset) settles in like the rest of Folio.
 */
const authForm = {
  elements: {
    cardBox: "max-w-none overflow-visible rounded-none border-0 bg-transparent shadow-none",
    card: "gap-7 overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none",
    header: "settle-step items-start text-left",
    headerTitle: "text-screen text-balance",
    headerSubtitle: "mt-2 text-[0.9375rem] text-pretty text-soft",
    main: "settle-step gap-6 [--delay:70ms]",
    footer: "settle-step mt-7 bg-transparent bg-none p-0 [--delay:140ms]",
    footerAction: "m-0 p-0",
    footerAction__alternativeMethods: "mx-auto",
  },
};

/** Dresses every Clerk component in the tokens from app/globals.css. */
export const clerkAppearance: ClerkProps["appearance"] = {
  // Ordered in globals.css, so Tailwind classes win over Clerk's own styles.
  cssLayerName: "clerk",
  captcha: { theme: "dark", size: "flexible" },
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
    colorSuccess: "var(--color-fg)",
    colorWarning: "var(--color-fg)",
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
    formButtonPrimary: `${pill} border-solid bg-solid text-on-solid shadow-none hover:bg-solid hover:shadow-[0_0_0_0.3125rem_color-mix(in_srgb,var(--color-light)_16%,transparent)]`,
    buttonArrowIcon: "hidden",
    pricingTableCardFooterButton: pill,
    socialButtonsBlockButton: quietButton,
    socialButtonsIconButton: quietButton,
    alternativeMethodsBlockButton: quietButton,
    // Google's mark is the only one in color.
    providerIcon__google: "grayscale brightness-150",
    dividerLine: "bg-line",
    dividerText: "text-[0.8125rem] text-muted",
    formFieldLabel: "text-[0.8125rem] font-normal text-soft",
    // 16px on phones, so iOS doesn't zoom in on focus.
    formFieldInput: `${field} min-h-11 text-base sm:text-sm`,
    otpCodeField: "w-full",
    otpCodeFieldInputContainer: "w-full",
    otpCodeFieldInputs: "w-full gap-2",
    otpCodeFieldInput: `${field} h-12 w-auto min-w-0 flex-1 text-heading data-[focus-within=true]:border-fg data-[focus-within=true]:ring-4 data-[focus-within=true]:ring-fg/10`,
    formFieldAction: textLink,
    formResendCodeLink: textLink,
    footerActionText: "text-sm text-soft",
    footerActionLink: `${textLink} text-sm`,
  },
  signIn: authForm,
  signUp: authForm,
  // components/billing/checkout-watch.tsx looks for it.
  checkout: { elements: { drawerRoot: CHECKOUT_CLASS } },
};

/** Clerk's wording where ours differs. Anything missing here keeps Clerk's text. */
export const clerkWording: ClerkProps["localization"] = {
  signIn: {
    start: {
      title: "Welcome back",
      subtitle: "Log in to get back to your sites.",
      actionText: "New to Folio?",
      actionLink: "Create an account",
    },
    // Each is followed by the address the code went to.
    emailCode: { subtitle: "We sent a code to" },
    forgotPassword: { subtitle_email: "We sent a code to" },
  },
  signUp: {
    start: {
      title: "Create your account",
      subtitle: "It’s free, and your site is next.",
      actionText: "Already have an account?",
      actionLink: "Log in",
    },
    emailCode: { subtitle: "We sent a code to" },
  },
};
