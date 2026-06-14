import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const POSTGRES_URL = process.env.POSTGRES_URL;

function getPostgresUrl(): string {
  if (!POSTGRES_URL || typeof POSTGRES_URL !== "string" || POSTGRES_URL.trim() === "") {
    throw new Error(
      "POSTGRES_URL is not configured. Please set POSTGRES_URL in .env.local with your Neon pooled connection string. See https://neon.tech/docs/connect/connection-pooling"
    );
  }
  return POSTGRES_URL;
}

const globalForDrizzle = globalThis as unknown as {
  postgresClient: ReturnType<typeof postgres> | undefined;
  drizzleDb: ReturnType<typeof drizzle> | undefined;
};

function getClient() {
  if (globalForDrizzle.postgresClient) {
    return globalForDrizzle.postgresClient;
  }
  const url = getPostgresUrl();
  const client = postgres(url);
  if (process.env.NODE_ENV !== "production") {
    globalForDrizzle.postgresClient = client;
  }
  return client;
}

export function getDb() {
  if (globalForDrizzle.drizzleDb) {
    return globalForDrizzle.drizzleDb;
  }
  const client = getClient();
  const db = drizzle(client);
  if (process.env.NODE_ENV !== "production") {
    globalForDrizzle.drizzleDb = db;
  }
  return db;
}
