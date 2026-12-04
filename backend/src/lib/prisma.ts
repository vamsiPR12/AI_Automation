import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing from .env");
}

const adapter = new PrismaPg({
  connectionString,
});

export const prisma = new PrismaClient({
  adapter,
});

export async function checkDatabaseConnection() {
  const result = await prisma.$queryRaw<
    Array<{ currentDatabase: string; currentTime: Date }>
  >`
    SELECT
      current_database() AS "currentDatabase",
      NOW() AS "currentTime"
  `;

  return result;
}