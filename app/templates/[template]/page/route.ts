import { renderPage } from "@/lib/site/render";
import { templates } from "@/lib/site/templates";
import { isTemplateId, templateIds } from "@/lib/site/templates/list";

export const generateStaticParams = () => templateIds.map((template) => ({ template }));

/** A template as its visitors would get it. The cards and the preview show it in a frame. */
export async function GET(_request: Request, { params }: RouteContext<"/templates/[template]/page">) {
  const { template } = await params;
  if (!isTemplateId(template)) return new Response("Not found", { status: 404 });
  return new Response(await renderPage(templates[template].site), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "sandbox allow-same-origin; frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
      // It's a sample, and search engines should find the page around it.
      "X-Robots-Tag": "noindex",
    },
  });
}
