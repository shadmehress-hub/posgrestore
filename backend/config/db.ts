import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";

dotenv.config();

export function buildConnectionString(
  env: NodeJS.ProcessEnv = process.env
): string {
  const directUrl = env.DATABASE_URL?.trim();
  if (directUrl) {
    return directUrl;
  }

  const user = encodeURIComponent(env.PGUSER ?? "");
  const password = encodeURIComponent(env.PGPASSWORD ?? "");
  const host = env.PGHOST ?? "";
  const database = encodeURIComponent(env.PGDATABASE ?? "");

  return `postgresql://${user}:${password}@${host}/${database}?sslmode=require`;
}

export const sql = neon(buildConnectionString());
