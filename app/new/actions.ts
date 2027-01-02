"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { MAX_PROMPT, tooLong } from "@/lib/saved-prompt";
import { createBuild, isId } from "@/lib/site/store";

export type Started = { siteId: string } | { problem: string };

/** Makes a site for this prompt. The editor then builds it. A retry sends the same `id`. */
export async function startBuild(prompt: string, id: string): Promise<Started> {
  const { userId } = await auth();
  if (!userId) return { problem: "You’re logged out. Log in again to build your site." };
  const text = typeof prompt === "string" ? prompt.trim() : "";
  if (!text) return { problem: "Describe your site first. A sentence is enough." };
  if (text.length > MAX_PROMPT) return { problem: tooLong };
  if (!isId(id)) return { problem: "That didn’t work. Reload the page, then try again." };
  const siteId = await createBuild(userId, text, id);
  // So that going back shows it on the dashboard.
  revalidatePath("/dashboard");
  return { siteId };
}
