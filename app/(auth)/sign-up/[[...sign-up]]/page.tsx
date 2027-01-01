import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormLoading } from "@/components/auth-form-loading";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  const loading = <AuthFormLoading fields={2} />;
  return (
    <Suspense fallback={loading}>
      <SignUp fallback={loading} />
    </Suspense>
  );
}
