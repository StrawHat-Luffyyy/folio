import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Labels every analytics event. Preview deployments count as dev.
    NEXT_PUBLIC_APP_ENV:
      process.env.VERCEL_ENV === "production" ? "prod" : "dev",
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
