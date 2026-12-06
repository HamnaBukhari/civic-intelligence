import assert from "node:assert/strict";
import express from "express";
import test from "node:test";
import { registerErrorHandler } from "./error-handler";
import { createTestClient, startTestServer } from "./test-support/http";

test("central error middleware logs internally but sanitizes client responses", async (t) => {
  const app = express();
  app.get("/explode", () => {
    throw new Error("database password and stack details");
  });
  registerErrorHandler(app);

  const server = await startTestServer(app);
  t.after(() => server.close());

  const response = await createTestClient(server.baseUrl).request("GET", "/explode");
  assert.equal(response.status, 500);
  assert.deepEqual(response.json(), { error: "Internal server error" });
  assert.doesNotMatch(response.text, /database password|stack details/);
});
