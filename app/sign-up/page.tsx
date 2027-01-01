import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { SimplePage } from "@/components/simple-page";
import { SavedPrompt } from "./saved-prompt";

export const metadata: Metadata = { title: "Sign up" };

// Stands in until Clerk sign-up replaces it.
export default function SignUpPage() {
  return (
    <SimplePage title="Sign-up is almost here">
      <SavedPrompt />
      <ButtonLink href="/" variant="secondary">
        Back to the homepage
      </ButtonLink>
    </SimplePage>
  );
}
