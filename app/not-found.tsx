import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { SimplePage } from "@/components/simple-page";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SimplePage title="This page doesn’t exist">
      <p className="text-soft">
        The link may be old, or the address may have a typo.
      </p>
      <ButtonLink href="/">Go to the homepage</ButtonLink>
    </SimplePage>
  );
}
