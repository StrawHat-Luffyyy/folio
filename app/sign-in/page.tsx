import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { SimplePage } from "@/components/simple-page";

export const metadata: Metadata = { title: "Log in" };

// Stands in until Clerk sign-in replaces it.
export default function SignInPage() {
  return (
    <SimplePage title="Log in is almost here">
      <p className="text-soft">
        Accounts aren’t open yet. You can still describe your site on the
        homepage, and we’ll keep your prompt in this browser.
      </p>
      <ButtonLink href="/" variant="secondary">
        Back to the homepage
      </ButtonLink>
    </SimplePage>
  );
}
