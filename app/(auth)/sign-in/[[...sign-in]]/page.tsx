import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormLoading } from "@/components/auth-form-loading";

export const metadata: Metadata = { title: "Log in" };

export default function SignInPage() {
  const loading = <AuthFormLoading fields={1} />;
  return (
    <Suspense fallback={loading}>
      <SignIn fallback={loading} />
    </Suspense>
  );
}
