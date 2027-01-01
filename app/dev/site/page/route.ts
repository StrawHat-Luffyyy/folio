import { notFound } from "next/navigation";
import { renderPage } from "@/lib/site/render";
import { samplePortfolio } from "@/lib/site/sample";

/** The sample portfolio as visitors would get it: one HTML document, no JavaScript. */
export async function GET() {
  // The dev layout doesn't cover route handlers.
  if (process.env.NODE_ENV !== "development") notFound();
  return new Response(await renderPage(samplePortfolio), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
