import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormLoading, AuthPage } from "@/components/auth-page";
import { SavedPrompt } from "@/components/saved-prompt";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <AuthPage>
      <SavedPrompt />
      <Suspense fallback={<AuthFormLoading />}>
        <SignUp fallback={<AuthFormLoading />} />
      </Suspense>
    </AuthPage>
  );
}
