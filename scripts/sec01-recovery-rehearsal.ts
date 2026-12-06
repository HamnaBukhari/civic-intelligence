import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestDatabase } from "../server/test-support/postgres";

function gitRevision(revision: string): string {
  return execFileSync("git", ["rev-parse", revision], { encoding: "utf8" }).trim();
}

function materializeSourceCheckpoint(revision: string, destination: string): void {
  const archive = execFileSync("git", ["archive", "--format=tar", revision], {
    maxBuffer: 64 * 1024 * 1024,
  });
  execFileSync("tar", ["-x", "-f", "-", "-C", destination], { input: archive });
}

async function main(): Promise<void> {
  const currentRevision = gitRevision("HEAD");
  const rollbackRevision = gitRevision("HEAD^");
  const sourceDirectory = mkdtempSync(join(tmpdir(), "sec01-rollback-source-"));
  const backupDirectory = mkdtempSync(join(tmpdir(), "sec01-database-backup-"));
  const backupPath = join(backupDirectory, "synthetic.backup");
  const fixture = await createTestDatabase();

  try {
    materializeSourceCheckpoint(rollbackRevision, sourceDirectory);
    assert.equal(readFileSync(join(sourceDirectory, "package.json"), "utf8").includes("\"name\""), true);

    await fixture.pool.query(`
      INSERT INTO users (id) VALUES ('rehearsal-user');
      INSERT INTO conversations (user_id, title) VALUES ('rehearsal-user', 'Synthetic recovery conversation');
      INSERT INTO messages (conversation_id, role, content)
      VALUES (1, 'user', 'Synthetic recovery message');
      INSERT INTO ai_usage_daily (user_id, usage_day, scope, request_count, cost_micros)
      VALUES ('rehearsal-user', '2099-01-01', 'chat', 2, 100);
    `);

    execFileSync(
      "pg_dump",
      [
        "--host",
        "127.0.0.1",
        "--port",
        String(fixture.port),
        "--username",
        "sec01_test",
        "--dbname",
        "postgres",
        "--format=custom",
        "--file",
        backupPath,
      ],
      { stdio: "inherit" },
    );

    const before = await fixture.pool.query(`
      SELECT
        (SELECT count(*) FROM users) AS users,
        (SELECT count(*) FROM conversations) AS conversations,
        (SELECT count(*) FROM messages) AS messages,
        (SELECT count(*) FROM ai_usage_daily) AS ai_usage_daily
    `);
    assert.deepEqual(before.rows, [
      { users: "1", conversations: "1", messages: "1", ai_usage_daily: "1" },
    ]);

    await fixture.pool.query("TRUNCATE messages, conversations, ai_usage_daily, users RESTART IDENTITY CASCADE");
    const emptied = await fixture.pool.query("SELECT count(*) FROM users");
    assert.equal(emptied.rows[0].count, "0");

    execFileSync(
      "pg_restore",
      [
        "--clean",
        "--if-exists",
        "--exit-on-error",
        "--no-owner",
        "--no-privileges",
        "--host",
        "127.0.0.1",
        "--port",
        String(fixture.port),
        "--username",
        "sec01_test",
        "--dbname",
        "postgres",
        backupPath,
      ],
      { stdio: "inherit" },
    );

    const after = await fixture.pool.query(`
      SELECT
        (SELECT count(*) FROM users) AS users,
        (SELECT count(*) FROM conversations) AS conversations,
        (SELECT count(*) FROM messages) AS messages,
        (SELECT count(*) FROM ai_usage_daily) AS ai_usage_daily,
        (SELECT content FROM messages LIMIT 1) AS message
    `);
    assert.deepEqual(after.rows, [
      {
        users: "1",
        conversations: "1",
        messages: "1",
        ai_usage_daily: "1",
        message: "Synthetic recovery message",
      },
    ]);

    writeFileSync(
      process.stdout.fd,
      `SEC-01 non-production recovery rehearsal passed: rollback=${rollbackRevision} current=${currentRevision} backup=synthetic.backup restoredRows=4\n`,
    );
  } finally {
    await fixture.close();
    rmSync(sourceDirectory, { recursive: true, force: true });
    rmSync(backupDirectory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("SEC-01 recovery rehearsal failed:", error);
  process.exitCode = 1;
});
