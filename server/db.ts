import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";

// For development, use a mock database URL if none is provided
const databaseUrl = process.env.DATABASE_URL || 'postgresql://localhost:5432/novumdesk';
const isDevelopment = process.env.NODE_ENV === 'development' && process.env.USE_DEV_AUTH === 'true';

if (!process.env.DATABASE_URL && isDevelopment) {
  console.warn("⚠️  DATABASE_URL not set. Using mock database for development.");
  console.warn("   To use a real database, set DATABASE_URL in your .env file");
  console.warn("   The app will work without a database in development mode.");
}

// Only create database connection if DATABASE_URL is provided
let pool: Pool | null = null;
let db: any = null;

if (process.env.DATABASE_URL) {
  try {
    pool = new Pool({ connectionString: databaseUrl });
    db = drizzle(pool, { schema });
    // Verify connectivity asynchronously; if it fails, fall back to dev mode (no DB)
    pool.query("select 1").catch((error) => {
      console.warn("⚠️  Failed to connect to database:", error);
      console.warn("   Continuing in development mode without database...");
      pool = null as any;
      db = null;
    });
  } catch (error) {
    console.warn("⚠️  Failed to connect to database:", error);
    console.warn("   Continuing in development mode without database...");
    pool = null;
    db = null;
  }
}

export { pool, db };