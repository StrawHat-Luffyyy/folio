import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { SimplePage } from "@/components/simple-page";

export const metadata: Metadata = { title: "Site not found" };

/** Says the same for a site that doesn't exist and one that belongs to someone else. */
export default function SiteNotFound() {
  return (
    <SimplePage title="There’s no site here">
      <p className="text-soft">
        The link may be wrong, or the site may belong to another account.
      </p>
      <ButtonLink href="/dashboard">Go to your sites</ButtonLink>
    </SimplePage>
  );
}
