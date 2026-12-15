import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "prisma/config";

/**
 * Prisma CLI config. Next.js reads `.env.local` on its own; the Prisma CLI
 * doesn't, so load it here (then `.env`), the same files and order Next uses.
 * A variable already set in the shell or by the host (Vercel) always wins:
 * `loadEnvFile` never overwrites one.
 */
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) loadEnvFile(file);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Not `env()`, which throws when it's missing: `prisma generate` (run on
  // install) needs no database. Commands that connect still refuse without it.
  datasource: { url: process.env.DATABASE_URL || undefined },
});
