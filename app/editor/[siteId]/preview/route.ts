import { auth } from "@clerk/nextjs/server";
import { renderPage } from "@/lib/site/render";
import { getDraft } from "@/lib/site/store";

/** The draft as visitors would see it, for its owner only. The dashboard shows it in a card. */
export async function GET(_request: Request, { params }: RouteContext<"/editor/[siteId]/preview">) {
  const { userId } = await auth();
  const { siteId } = await params;
  const site = userId && (await getDraft(userId, siteId));
  if (!site) return new Response("Not found", { status: 404 });
  return new Response(await renderPage(site), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      // Its own policy allows no scripts. This one also covers opening it outside the dashboard.
      "Content-Security-Policy": "sandbox allow-same-origin; frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
