import assert from "node:assert/strict";
import test from "node:test";
import { createAiBudgetConsumer } from "./ai-usage";
import { createTestDatabase } from "./test-support/postgres";

const testBudget = {
  maxRequests: 3,
  maxCostMicros: 3,
  estimatedCostMicros: 1,
  label: "integration requests",
};

test("PostgreSQL-backed AI budget is atomic under concurrent requests", async (t) => {
  const fixture = await createTestDatabase();
  t.after(() => fixture.close());
  await fixture.pool.query("INSERT INTO users (id) VALUES ('quota-user')");

  const consume = createAiBudgetConsumer(fixture.database);
  const results = await Promise.all(
    Array.from({ length: 12 }, () => consume("quota-user", "chat", testBudget)),
  );

  assert.equal(results.filter((result) => result.allowed).length, 3);
  assert.equal(results.filter((result) => !result.allowed).length, 9);
  assert.ok(results.every((result) => result.allowed || result.status === 429));
});

test("PostgreSQL-backed AI budget enforces the cost ceiling under concurrency", async (t) => {
  const fixture = await createTestDatabase();
  t.after(() => fixture.close());
  await fixture.pool.query("INSERT INTO users (id) VALUES ('cost-user')");

  const consume = createAiBudgetConsumer(fixture.database);
  const budget = {
    maxRequests: 12,
    maxCostMicros: 3,
    estimatedCostMicros: 2,
    label: "cost-limited requests",
  };
  const results = await Promise.all(
    Array.from({ length: 8 }, () => consume("cost-user", "chat", budget)),
  );

  assert.equal(results.filter((result) => result.allowed).length, 1);
  assert.equal(results.filter((result) => !result.allowed).length, 7);
  assert.ok(results.every((result) => result.allowed || result.status === 429));

  const usage = await fixture.pool.query(
    "SELECT request_count, cost_micros FROM ai_usage_daily WHERE user_id = 'cost-user'",
  );
  assert.deepEqual(usage.rows, [{ request_count: 1, cost_micros: 2 }]);
});

test("AI budget state persists across consumer restart boundaries", async (t) => {
  const fixture = await createTestDatabase();
  t.after(() => fixture.close());
  await fixture.pool.query("INSERT INTO users (id) VALUES ('restart-user')");

  const firstProcess = createAiBudgetConsumer(fixture.database);
  assert.equal((await firstProcess("restart-user", "chat", testBudget)).allowed, true);
  assert.equal((await firstProcess("restart-user", "chat", testBudget)).allowed, true);

  // A new consumer instance represents a new application process. The state
  // remains in the isolated PostgreSQL-compatible database rather than memory.
  const restartedProcess = createAiBudgetConsumer(fixture.database);
  assert.equal((await restartedProcess("restart-user", "chat", testBudget)).allowed, true);
  const exhausted = await restartedProcess("restart-user", "chat", testBudget);
  assert.equal(exhausted.allowed, false);
  if (!exhausted.allowed) assert.equal(exhausted.status, 429);
});
