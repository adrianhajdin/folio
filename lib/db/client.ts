import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

/**
 * The one Prisma client. Each client holds its own connection pool, so dev
 * reloads reuse the instance kept on `globalThis` instead of opening more.
 */
const globalForDb = globalThis as unknown as { db?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// After `prisma generate` the reloaded module brings a new PrismaClient class; a client
// kept from before it doesn't know the new schema (unknown fields), so make a new one.
const kept = globalForDb.db instanceof PrismaClient ? globalForDb.db : undefined;
if (globalForDb.db && !kept) void globalForDb.db.$disconnect().catch(() => {});

export const db: PrismaClient = kept ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;
