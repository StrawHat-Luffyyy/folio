import { liveCard } from "@/lib/site/live";
import { slugProblem } from "@/lib/site/slug";

export const generateStaticParams = () => [{ slug: "-" }];

/** The image that LinkedIn, chat apps and our own share dialog show for a published site. */
export async function GET(_request: Request, { params }: RouteContext<"/s/[slug]/card.png">) {
  const { slug } = await params;
  const card = slugProblem(slug) ? null : await liveCard(slug);
  if (!card) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(card), {
    headers: { "Content-Type": "image/png", "X-Content-Type-Options": "nosniff" },
  });
}
