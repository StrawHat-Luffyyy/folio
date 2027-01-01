import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Labels every analytics event. Preview deployments count as dev.
    NEXT_PUBLIC_APP_ENV:
      process.env.VERCEL_ENV === "production" ? "prod" : "dev",
  },
  experimental: {
    agentFeedback: true,
    // A save can hold a page and 20 undo steps, of up to 150 KB each.
    serverActions: { bodySizeLimit: "4mb" },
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
