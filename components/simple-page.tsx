import type { ReactNode } from "react";
import { Logo } from "./logo";

/** One short message on an otherwise empty page. */
export function SimplePage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="wrap py-4">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start justify-center gap-5 px-5 pt-8 pb-28">
        <h1 className="text-title text-balance">{title}</h1>
        {children}
      </main>
    </div>
  );
}
