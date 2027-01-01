import type { ReactNode } from "react";
import { Leaves } from "@/components/landing/leaves";
import { Logo } from "@/components/logo";
import { SavedPrompt } from "@/components/saved-prompt";

/**
 * Sign-in and sign-up: the form on one side, the landing page's closing surface on the
 * other. On a phone the surface is a band of light behind the logo. This is a layout, so
 * the surface keeps moving while people switch between the two pages.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate grid min-h-dvh grid-rows-[auto_auto_1fr] desk:grid-cols-2 desk:grid-rows-[auto_1fr]">
      <header className="px-5 py-4 desk:px-8">
        <Logo />
      </header>
      <aside className="px-5 desk:col-start-2 desk:row-span-2 desk:row-start-1 desk:p-3 desk:pl-0">
        <div className="desk:lit desk:sticky desk:top-3 desk:flex desk:h-[calc(100dvh-1.5rem)] desk:items-end desk:overflow-hidden desk:rounded-card desk:border desk:border-line desk:p-5">
          {/* Wider than the panel, which frames the crest of the wave where the light is. */}
          <Leaves className="absolute inset-x-0 top-0 -z-1 h-64 mask-b-from-30% opacity-70 desk:inset-x-auto desk:-top-[12%] desk:-left-[75%] desk:z-0 desk:h-full desk:w-[190%] desk:mask-none desk:opacity-100" />
          <SavedPrompt />
        </div>
      </aside>
      <main className="flex justify-center px-5 pt-10 pb-16 desk:items-center desk:px-8 desk:pt-4 desk:pb-20">
        <div className="w-full max-w-[25rem]">{children}</div>
      </main>
    </div>
  );
}
