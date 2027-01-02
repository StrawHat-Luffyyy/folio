import { useEffect, useState } from "react";
import { Button } from "@/components/button";

/** Copies a link, and says so on the button itself. */
export function CopyButton({
  text,
  label = "Copy link",
  variant,
}: {
  text: string;
  label?: string;
  variant?: "primary" | "secondary";
}) {
  const [result, setResult] = useState<{ text: string; worked: boolean } | null>(null);
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 2500);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    let worked = true;
    try {
      // Browsers leave the clipboard out on pages without https.
      await navigator.clipboard.writeText(text);
    } catch {
      worked = false;
    }
    setResult({ text, worked });
  }

  const now = result?.text === text ? result : null;
  return (
    <Button variant={variant} onClick={copy} className="shrink-0">
      <span aria-live="polite">{now ? (now.worked ? "Copied" : "Select and copy it") : label}</span>
    </Button>
  );
}
