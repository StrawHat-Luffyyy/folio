import type { NextConfig } from "next";

/**
 * Where uploaded images are. A Blob store's public address is made from its id, which is either set
 * by Vercel or a part of the token: vercel_blob_rw_<id>_<secret>. Only the id leaves the server.
 */
function blobHost(): string {
  const { BLOB_STORE_ID, BLOB_READ_WRITE_TOKEN } = process.env;
  const id = BLOB_STORE_ID?.trim().replace(/^store_/, "") || BLOB_READ_WRITE_TOKEN?.trim().split("_")[3];
  return id ? `${id.toLowerCase()}.public.blob.vercel-storage.com` : "";
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BLOB_HOST: blobHost(),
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
