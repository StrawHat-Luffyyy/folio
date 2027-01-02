import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { OpenEditor } from "@/components/editor/open-editor";
import { planOf } from "@/lib/billing/plan";
import { renderCanvas } from "@/lib/site/render";
import { getSite, isBuilding, usedEdits } from "@/lib/site/store";

export const metadata: Metadata = { title: "Editor" };

/** Opens one of the user's own sites. */
export default async function EditorPage({ params }: PageProps<"/editor/[siteId]">) {
  const { userId, has } = await auth.protect();
  const { siteId } = await params;
  // Prisma makes a random id for each query, which Next refuses while it prefetches the page.
  await io();
  // First this. The other way round, a build could save its last section in between.
  const isRunning = await isBuilding(userId, siteId);
  const [saved, used] = await Promise.all([getSite(userId, siteId), usedEdits(userId)]);
  if (!saved) notFound();
  const { site, revision, past, build, publication } = saved;
  return (
    <OpenEditor
      siteId={siteId}
      revision={revision}
      history={{ site, past }}
      build={build}
      isRunning={isRunning}
      publication={publication}
      plan={planOf(has)}
      used={used}
      canvas={await renderCanvas(site, past)}
    />
  );
}
