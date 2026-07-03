import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Lazy singletons, cached on globalThis so Next.js hot reloads in dev do not
// stack up connection pools. postgres-js honors sslmode=require when it is
// present in the DATABASE_URL query string (as Xata branch URLs have).
type GlobalWithDb = typeof globalThis & {
  __rocketrySql?: ReturnType<typeof postgres>;
  __rocketryMainSql?: ReturnType<typeof postgres>;
  __rocketryDb?: PostgresJsDatabase<typeof schema>;
};

const g = globalThis as GlobalWithDb;

export type SqlClient = ReturnType<typeof postgres>;

export function getSql(): ReturnType<typeof postgres> {
  if (!g.__rocketrySql) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set");
    }
    g.__rocketrySql = postgres(url, {
      max: 5,
      // Keeps the demo compatible with transaction-pooling proxies.
      prepare: false,
    });
  }
  return g.__rocketrySql;
}

// Optional second connection hook retained for future branch comparison tools.
// The current KB app does not use it in the product UI.
export function getMainSql(): SqlClient | null {
  const url = process.env.MAIN_DATABASE_URL;
  if (!url || url === process.env.DATABASE_URL) {
    return null;
  }
  if (!g.__rocketryMainSql) {
    g.__rocketryMainSql = postgres(url, { max: 5, prepare: false });
  }
  return g.__rocketryMainSql;
}

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (!g.__rocketryDb) {
    g.__rocketryDb = drizzle(getSql(), { schema });
  }
  return g.__rocketryDb;
}

// Used by the test suite so vitest can exit cleanly.
export async function closeDb(): Promise<void> {
  if (g.__rocketrySql) {
    await g.__rocketrySql.end();
    g.__rocketrySql = undefined;
    g.__rocketryDb = undefined;
  }
  if (g.__rocketryMainSql) {
    await g.__rocketryMainSql.end();
    g.__rocketryMainSql = undefined;
  }
}
