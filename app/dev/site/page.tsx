import type { Metadata } from "next";
import { PasteCheck } from "./paste-check";
import { SampleFrame } from "./sample-frame";

export const instant = false;
export const metadata: Metadata = { title: "Site check" };

export default function Page() {
  return (
    <main className="wrap py-16">
      <h1 className="text-title">Site check</h1>
      <p className="mt-3 max-w-xl text-soft">
        A hand-written portfolio, saved in the site format and turned into a page.
      </p>
      <SampleFrame />
      <PasteCheck />
    </main>
  );
}
