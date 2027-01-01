"use server";

import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { trackServer } from "./server";

/**
 * Sends `signed_up` once per account. The browser can call this at any time, so
 * everything comes from Clerk and a flag on the user keeps it to one event.
 */
export async function recordSignUp() {
  const user = await currentUser();
  if (!user || user.publicMetadata.signUpRecorded) return;

  // Marked first: a lost event is better than counting someone twice.
  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(user.id, {
    publicMetadata: { signUpRecorded: true },
  });
  const provider = user.externalAccounts[0]?.provider;
  // Two tabs can both get past the flag, so PostHog is also told this happens once.
  trackServer(
    user.id,
    "signed_up",
    { method: provider?.replace(/^oauth_/, "") ?? "email" },
    new Date(user.createdAt),
  );
}
