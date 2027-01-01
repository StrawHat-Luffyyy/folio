import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Editor } from "@/components/editor/editor";
import { renderCanvas } from "@/lib/site/render";
import { samplePortfolio } from "@/lib/site/sample";

export const metadata: Metadata = { title: "Editor" };

/** Opens the sample portfolio. Once sites are saved, this opens one of the user's own. */
export default async function EditorPage() {
  await auth.protect();
  return (
    <Editor
      siteId="sample"
      initialSite={samplePortfolio}
      canvas={await renderCanvas(samplePortfolio)}
    />
  );
}
