import "server-only";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "@/prisma/contract.d";
import contractJson from "@/prisma/contract.json" with { type: "json" };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Add it to .env.local, as .env.example shows.");
  return postgres({ contract: contractFromJson<Contract>(contractJson), url });
}

// In development this file runs again after each change, and the old connections would stay open.
const shared = globalThis as { folioDatabase?: ReturnType<typeof connect> };

/** The database. It connects on first use, so building the app needs none. */
export const database = () => (shared.folioDatabase ??= connect());
