import assert from "node:assert/strict";
import express from "express";
import test from "node:test";
import { registerHealthRoutes } from "./health";
import { createTestDatabase } from "./test-support/postgres";
import { startTestServer } from "./test-support/http";

test("health and readiness are JSON over HTTP with a real PostgreSQL readiness check", async (t) => {
  const fixture = await createTestDatabase();
  t.after(() => fixture.close());

  let readinessChecks = 0;
  const app = express();
  registerHealthRoutes(app, async () => {
    readinessChecks += 1;
    await fixture.pool.query("SELECT 1");
  });

  const server = await startTestServer(app);
  t.after(() => server.close());

  const health = await fetch(`${server.baseUrl}/healthz`);
  assert.equal(health.status, 200);
  assert.match(health.headers.get("content-type") ?? "", /^application\/json/);
  assert.deepEqual(await health.json(), { status: "ok" });

  const ready = await fetch(`${server.baseUrl}/readyz`);
  assert.equal(ready.status, 200);
  assert.match(ready.headers.get("content-type") ?? "", /^application\/json/);
  assert.deepEqual(await ready.json(), { status: "ready" });
  assert.equal(readinessChecks, 1);
});
