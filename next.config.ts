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
  // Font files never change under the same name. A new version of one needs a new name.
  headers: async () => [
    { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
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
