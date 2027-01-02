import { livePage, missingPage } from "@/lib/site/live";
import { slugProblem } from "@/lib/site/slug";

/** Next.js needs one to see that the page can be kept. This one can't be an address, so it asks no database. */
export const generateStaticParams = () => [{ slug: "-" }];

/**
 * A published site, as its visitors get it. It's plain HTML and not a page of the app, because those
 * load Clerk and PostHog.
 */
export async function GET(_request: Request, { params }: RouteContext<"/s/[slug]">) {
  const { slug } = await params;
  const page = slugProblem(slug) ? null : await livePage(slug);
  return new Response(page ?? (await missingPage()), {
    status: page ? 200 : 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // The page has its own policy. This part only works as a header.
      "Content-Security-Policy": "frame-ancestors 'self'",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
