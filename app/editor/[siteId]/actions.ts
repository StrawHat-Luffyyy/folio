"use server";

import { auth } from "@clerk/nextjs/server";
import type { Save, SaveResult } from "@/lib/site/autosave";
import { saveSite } from "@/lib/site/store";

/** Saves what changed in the editor. The store checks that the site belongs to this user. */
export async function save(changes: Save): Promise<SaveResult> {
  const { userId } = await auth();
  return userId ? saveSite(userId, changes) : { status: "signed-out" };
}
