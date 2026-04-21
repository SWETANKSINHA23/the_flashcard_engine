import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Prisma Client Singleton for Next.js (Prisma 7 + @prisma/adapter-pg)
 *
 * Prisma 7 requires a driver adapter for database connections instead of
 * the old `datasources.db.url` constructor option.
 *
 * In development, Next.js hot-reload causes the module cache to be cleared,
 * which would ordinarily create a new PrismaClient on every file change —
 * exhausting database connections quickly.
 *
 * This pattern persists the client on `globalThis` so it survives hot reloads,
 * while creating a fresh instance on first boot and in production.
 *
 * Reference: https://www.prisma.io/docs/guides/performance-and-optimization/connection-management
 */

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/flashcard_engine";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: DATABASE_URL });
  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
}

const prisma: PrismaClient = globalThis.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}

export default prisma;
