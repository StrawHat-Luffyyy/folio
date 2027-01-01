import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Identity } from "@/components/identity";
import { clerkAppearance, clerkWording } from "@/lib/clerk-appearance";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Folio · Describe it. Get a site people remember.",
    template: "%s · Folio",
  },
  description:
    "A portfolio, a landing page or a link page. Describe it in a few sentences and get a designed site in minutes.",
};

export const viewport: Viewport = {
  // The browser's own UI can't read CSS variables. Same value as --color-bg.
  themeColor: "#070708",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${fontVariables} antialiased`}
    >
      <body>
        <ClerkProvider
          appearance={clerkAppearance}
          localization={clerkWording}
          signInFallbackRedirectUrl="/new"
          signUpFallbackRedirectUrl="/new"
        >
          <Identity />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
