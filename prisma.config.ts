import { loadEnvFile } from "node:process";
import { defineConfig as ormConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

try {
  // Next.js reads this file by itself. Prisma's commands don't.
  loadEnvFile(".env.local");
} catch {
  // No such file, as on a server. The variables are already set there.
}

// The app uses Prisma's connection pool. Migrations can't, so they go to the database itself, which
// has the same address without "pooled".
const connection = process.env.DATABASE_URL?.replace("@pooled.db.prisma.io", "@db.prisma.io");

export default definePrismaConfig({
  orm: ormConfig({
    contract: "./prisma/contract.prisma",
    migrations: { dir: "./prisma/migrations" },
    // Most commands, such as `contract emit`, need no database.
    db: connection ? { connection } : {},
  }),
});
