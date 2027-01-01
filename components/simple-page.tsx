import type { ReactNode } from "react";
import { Logo } from "./logo";

/** One short message on an otherwise empty page. */
export function SimplePage({
  title,
  account,
  children,
}: {
  /** Leave out when the heading depends on what the page finds. */
  title?: string;
  account?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="wrap flex items-center justify-between py-4">
        <Logo />
        {account}
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start justify-center gap-5 px-5 pt-8 pb-28">
        {title && <h1 className="text-title text-balance">{title}</h1>}
        {children}
      </main>
    </div>
  );
}
