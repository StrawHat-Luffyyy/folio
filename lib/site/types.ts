import type { PairingId } from "./theme";

export type Site = {
  theme: Theme;
  info: PageInfo;
  sections: Section[];
};

export type Theme = {
  /** Hex colors. Paper is the background and ink the text; dark mode swaps them. */
  colors: { paper: string; ink: string; accent: string };
  fonts: PairingId;
  corners: "sharp" | "soft" | "round";
  mode: "light" | "dark";
};

export type PageInfo = { title: string; description: string };

export type Section = {
  /** A readable slug such as `work`. Links to `#work` jump here. */
  id: string;
  name: string;
  hidden: boolean;
  /** Always the output of `cleanHtml`. Only change.ts writes it. */
  html: string;
};

/** A change that can't be made. The message is safe to show. */
export class SiteError extends Error {
  name = "SiteError";
}
