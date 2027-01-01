"use client";

import { ErrorScreen } from "../error-screen";

export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen title="We couldn’t load your sites" error={error} retry={retry} />;
}
