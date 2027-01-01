import { Logo } from "@/components/logo";

/** The editor's frame, empty, so nothing jumps when it arrives. */
export default function Loading() {
  return (
    <div className="grid h-dvh grid-rows-[3.5rem_minmax(0,1fr)]">
      <header className="flex items-center border-b border-line bg-surface px-3 desk:px-4">
        <Logo />
      </header>
      <div className="grid desk:grid-cols-[minmax(0,1fr)_18.75rem]">
        <p role="status" className="self-center text-center text-soft">
          Opening your page…
        </p>
        <div className="hidden border-l border-line bg-surface desk:block" />
      </div>
    </div>
  );
}
