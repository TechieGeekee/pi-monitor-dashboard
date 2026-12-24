import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import * as schema from "@shared/schema";
import { env } from "./env";

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
export const db = drizzle(pool, { schema });

export async function runMigrations(): Promise<void> {
  const { rows } = await pool.query(
    `select to_regclass('public.users') is not null as has_tables,
            to_regclass('drizzle.__drizzle_migrations') is not null as has_history`,
  );
  if (rows[0].has_tables && !rows[0].has_history) {
    console.log("Database was created with db:push; skipping migrations. Run `npm run db:push` after schema changes.");
    return;
  }
  await migrate(db, { migrationsFolder: "migrations" });
}
