import type { ReactNode } from "react";
import { AccountButton } from "@/components/account-button";
import { Logo } from "@/components/logo";

/** What the dashboard looks like around its sites, also while they load. */
export function DashboardFrame({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="wrap flex items-center justify-between py-4">
        <Logo />
        <AccountButton />
      </header>
      <main className="wrap pt-8 pb-28 desk:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <h1 className="text-title">Your sites</h1>
          {action}
        </div>
        {children}
      </main>
    </div>
  );
}

export const grid = "mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 desk:mt-14 desk:grid-cols-3";
