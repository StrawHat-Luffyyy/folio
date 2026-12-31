export const posthogToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
export const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

/** What to tell a developer when PostHog can't start, or null when it can. */
export function missingConfigMessage(): string | null {
  const missing = !posthogToken
    ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
    : !posthogHost
      ? "NEXT_PUBLIC_POSTHOG_HOST"
      : null;
  return (
    missing &&
    `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
  );
}
