import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // Next.js puts this in place of the package, which only says that a file isn't for browsers.
    alias: { "server-only": "next/dist/compiled/server-only/empty.js" },
  },
  test: {
    include: ["{app,lib}/**/*.test.ts"],
    globalSetup: "test/database.ts",
    // No such store. Tests never upload anything.
    env: {
      NEXT_PUBLIC_BLOB_HOST: "folio-test.public.blob.vercel-storage.com",
      NEXT_PUBLIC_APP_URL: "https://folio.test",
    },
    // The test database is one Postgres session, so files using it together would mix up their queries.
    fileParallelism: false,
  },
});
