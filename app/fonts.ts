import {
  Bricolage_Grotesque,
  Geist,
  Geist_Mono,
  Unbounded,
} from "next/font/google";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

// These two only appear in small samples of users' sites.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  preload: false,
});

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  preload: false,
});

/** Goes on `<html>`. globals.css turns these variables into font classes. */
export const fontVariables = [geistSans, geistMono, bricolage, unbounded]
  .map((font) => font.variable)
  .join(" ");
