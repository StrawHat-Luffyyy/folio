"use server";

import { notFound } from "next/navigation";
import { createSite, insertSection } from "@/lib/site/change";
import { renderPage } from "@/lib/site/render";
import { SiteError } from "@/lib/site/types";

export type PasteResult =
  | { html: string; removed: string[]; page: string }
  | { error: string };

/** Puts pasted HTML on an empty site, the same way any other change gets there. */
export async function cleanPasted(html: string): Promise<PasteResult> {
  if (process.env.NODE_ENV !== "development") notFound();
  try {
    const { site, removed } = insertSection(createSite().site, { name: "Pasted", html });
    return { html: site.sections[0].html, removed, page: await renderPage(site) };
  } catch (error) {
    if (error instanceof SiteError) return { error: error.message };
    throw error;
  }
}
