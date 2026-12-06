import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

export async function createTestDatabase() {
  if (process.env.TEST_DATABASE_URL) {
    return createExternalTestDatabase(process.env.TEST_DATABASE_URL);
  }
  const dataDirectory = mkdtempSync(join(tmpdir(), "sec01-postgres-"));
  const port = await findFreePort();
  const logPath = join(dataDirectory, "postgres.log");
  let pool: pg.Pool | undefined;

  try {
    execFileSync("initdb", ["-D", dataDirectory, "--username=sec01_test", "--auth=trust"], {
      stdio: "ignore",
    });
    execFileSync(
      "pg_ctl",
      ["-D", dataDirectory, "-o", `-p ${port} -h 127.0.0.1 -k ${dataDirectory}`, "-l", logPath, "-w", "start"],
      { stdio: "ignore" },
    );

    pool = new pg.Pool({
      host: "127.0.0.1",
      port,
      user: "sec01_test",
      database: "postgres",
      max: 4,
    });
    await initializeSchema(pool);
  } catch (error) {
    if (pool) await pool.end().catch(() => undefined);
    stopPostgres(dataDirectory);
    rmSync(dataDirectory, { recursive: true, force: true });
    throw error;
  }

  const database = drizzle(pool, { schema });

  return {
    database,
    pool,
    port,
    async close() {
      await pool.end();
      stopPostgres(dataDirectory);
      rmSync(dataDirectory, { recursive: true, force: true });
    },
  };
}

// A dedicated test server lets Windows and CI run the same real-PostgreSQL
// tests without initdb on PATH. Every fixture gets a newly created database.
async function createExternalTestDatabase(connectionString: string) {
  const databaseName = `civic_test_${randomUUID().replaceAll("-", "")}`;
  const admin = new pg.Pool({ connectionString, max: 1 });
  const target = new URL(connectionString);
  target.pathname = `/${databaseName}`;
  const pool = new pg.Pool({ connectionString: target.toString(), max: 4 });
  let created = false;
  try {
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    created = true;
    await initializeSchema(pool);
  } catch (error) {
    await pool.end().catch(() => undefined);
    if (created) await admin.query(`DROP DATABASE "${databaseName}"`).catch(() => undefined);
    await admin.end();
    throw error;
  }
  return {
    database: drizzle(pool, { schema }),
    pool,
    port: Number(target.port || 5432),
    async close() {
      await pool.end();
      try {
        // Let PostgreSQL wait for pool disconnects instead of force-terminating
        // sockets that may still be completing their shutdown on fast runners.
        await admin.query(`DROP DATABASE "${databaseName}"`);
      } finally {
        await admin.end();
      }
    },
  };
}

async function initializeSchema(pool: pg.Pool) {
  await pool.query(`
      CREATE TABLE users (
        id VARCHAR PRIMARY KEY
      );

      CREATE TABLE conversations (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR REFERENCES users(id),
        title TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE messages (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE ai_usage_daily (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        usage_day TEXT NOT NULL,
        scope TEXT NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0,
        cost_micros INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT ai_usage_daily_user_day_scope_unique UNIQUE (user_id, usage_day, scope)
      );
  `);
}

async function findFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Could not reserve a test database port");
  }
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return port;
}

function stopPostgres(dataDirectory: string): void {
  try {
    execFileSync("pg_ctl", ["-D", dataDirectory, "-m", "immediate", "-w", "stop"], {
      stdio: "ignore",
    });
  } catch {
    // The cluster may not have started or may already be stopped.
  }
}
