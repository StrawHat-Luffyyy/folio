import type { ReactNode } from "react";
import { Logo } from "./logo";

/** The sign-in and sign-up screens: one form, centered under the logo. */
export function AuthPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="wrap py-4">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-[27.5rem] flex-1 flex-col items-center justify-center gap-5 px-5 pt-6 pb-20">
        {children}
      </main>
    </div>
  );
}

/** Holds the form's place until Clerk has loaded. */
export function AuthFormLoading() {
  return (
    <div
      role="status"
      className="lit flex min-h-96 w-full items-center justify-center rounded-card border border-line bg-surface text-sm text-muted"
    >
      Loading…
    </div>
  );
}
