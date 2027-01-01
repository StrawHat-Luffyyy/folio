import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { AccountButton } from "@/components/account-button";
import { SimplePage } from "@/components/simple-page";
import { NewSite } from "./new-site";

export const metadata: Metadata = { title: "Your new site" };

/** Where people land after signing up. The editor and the AI build open here later. */
export default async function NewSitePage() {
  await auth.protect();
  return (
    <SimplePage account={<AccountButton />}>
      <NewSite />
    </SimplePage>
  );
}
