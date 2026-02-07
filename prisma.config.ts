// Prisma CLI does not auto-load Next.js env files. This makes `.env` work for
// migrate/seed commands in a standard Node environment.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "./prisma/schema.prisma",
  migrations: {
    path: "./prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});

