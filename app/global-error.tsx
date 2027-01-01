"use client";

import { fontVariables } from "./fonts";
import "./globals.css";
import { ErrorScreen } from "./error-screen";

// Replaces the root layout when the layout itself fails.
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body>
        <title>Something went wrong · Folio</title>
        <ErrorScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
