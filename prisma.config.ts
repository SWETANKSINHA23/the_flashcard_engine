import { defineConfig } from "prisma/config";

// Prisma 7+ configuration file
// Reference: https://pris.ly/d/prisma7-client-config
//
// PostgreSQL 17 on this machine uses trust auth on localhost,
// so no password is required. The connection string uses an
// empty password segment.

export default defineConfig({
  earlyAccess: true,
  schema: "./prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/flashcard_engine",
  },
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
});
