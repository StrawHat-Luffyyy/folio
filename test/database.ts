import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

/**
 * A Postgres that lives in memory for one run of the tests, built with the real migrations. The
 * tests get its address as DATABASE_URL, so they never reach the one in .env.local.
 */
export default async function startDatabase() {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: 0, maxConnections: 20 });
  const stop = async () => {
    await server.stop();
    await db.close();
  };

  try {
    await server.start();
    const url = `postgres://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`;
    await promisify(execFile)(
      process.execPath,
      ["node_modules/prisma/dist/prisma.js", "db", "migrate", "--db", url, "--no-advance-ref"],
      { env: { ...process.env, DO_NOT_TRACK: "1" } },
    );
    process.env.DATABASE_URL = url;
  } catch (error) {
    // What went wrong first is what helps, even if stopping fails too.
    await stop().catch(() => {});
    throw error;
  }
  return stop;
}
