"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { samplePortfolio } from "@/lib/site/sample";
import { createSite } from "@/lib/site/store";

/** Makes the user their own copy of the sample portfolio and opens it. */
export async function copySample() {
  const { userId } = await auth.protect();
  const siteId = await createSite(userId, samplePortfolio);
  // So that going back shows it on the dashboard.
  revalidatePath("/dashboard");
  redirect(`/editor/${siteId}`);
}
