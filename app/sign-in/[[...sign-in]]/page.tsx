import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormLoading, AuthPage } from "@/components/auth-page";

export const metadata: Metadata = { title: "Log in" };

export default function SignInPage() {
  return (
    <AuthPage>
      <Suspense fallback={<AuthFormLoading />}>
        <SignIn fallback={<AuthFormLoading />} />
      </Suspense>
    </AuthPage>
  );
}
