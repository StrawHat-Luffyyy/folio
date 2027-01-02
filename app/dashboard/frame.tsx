import Link from "next/link";
import type { ReactNode } from "react";
import { AccountButton } from "@/components/account-button";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";

/** What the dashboard looks like around its sites, also while they load. */
export function DashboardFrame({
  title = "Your sites",
  hasBack = false,
  action,
  children,
}: {
  title?: string;
  /** It's about one site or the account, so there's a way back to all sites. */
  hasBack?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="wrap flex items-center justify-between py-4">
        <Logo />
        <AccountButton />
      </header>
      <main className="wrap pt-8 pb-28 desk:pt-14">
        {hasBack && (
          <Link
            href="/dashboard"
            className="-mt-4 mb-3 inline-flex min-h-11 items-center gap-2 text-sm text-soft transition-colors hover:text-fg"
          >
            <Icon name="arrow" className="size-4 rotate-180" />
            Your sites
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <h1 className={`min-w-0 text-title break-words ${hasBack ? "ph-no-capture" : ""}`}>{title}</h1>
          {action}
        </div>
        {children}
      </main>
    </div>
  );
}

export const grid = "mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 desk:mt-14 desk:grid-cols-3";
