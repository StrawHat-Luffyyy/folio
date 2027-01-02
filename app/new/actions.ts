"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { AI_EDITS, planOf, type Plan } from "@/lib/billing/plan";
import { MAX_PROMPT, tooLong } from "@/lib/saved-prompt";
import { createBuild, createSite, isId, ownsSite, usedEdits } from "@/lib/site/store";
import { templates } from "@/lib/site/templates";
import { isTemplateId } from "@/lib/site/templates/list";

/** With `limit` there are no AI edits left on that plan, and no site was made. */
export type Started = { siteId: string } | { problem: string } | { limit: Plan };

/**
 * Makes a site for this prompt, which the editor then builds. With a template it gets that design,
 * and a template without a prompt is copied as it is. A retry sends the same `id`.
 */
export async function startSite(prompt: string, id: string, template: string | null = null): Promise<Started> {
  const { userId, has } = await auth();
  if (!userId) return { problem: "You’re logged out. Log in again to build your site." };
  const text = typeof prompt === "string" ? prompt.trim() : "";
  const design = isTemplateId(template) ? template : undefined;
  // An old tab can still offer one we don't have any more. Building without it isn't what they chose.
  if (template !== null && !design) return { problem: "We don’t have that design any more. Choose another one." };
  if (!text && !design) return { problem: "Describe your site first. A sentence is enough." };
  if (text.length > MAX_PROMPT) return { problem: tooLong };
  if (!isId(id)) return { problem: "That didn’t work. Reload the page, then try again." };
  // The build checks this again. Asking here saves people from an empty site. A retry may have its site already.
  const plan = planOf(has);
  if (text && (await usedEdits(userId)) >= AI_EDITS[plan] && !(await ownsSite(userId, id))) return { limit: plan };
  const siteId =
    design && !text
      ? await createSite(userId, templates[design].site, id)
      : await createBuild(userId, text, id, design);
  // So that going back shows it on the dashboard.
  revalidatePath("/dashboard");
  return { siteId };
}
