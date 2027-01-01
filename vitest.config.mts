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
    // The test database is one Postgres session, so files using it together would mix up their queries.
    fileParallelism: false,
  },
});
