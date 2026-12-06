import assert from "node:assert/strict";
import express from "express";
import test from "node:test";
import { handleStaticFallback } from "./static";
import { applySecurityHeaders, csrfProtection } from "./security";
import { createTestClient, startTestServer } from "./test-support/http";

function createCsrfTestApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(csrfProtection);
  app.post("/api/state-change", (_req, res) => res.json({ ok: true }));
  return app;
}

test("CSRF integration honors forwarded HTTPS origin and rejects cross-site origin", async (t) => {
  const server = await startTestServer(createCsrfTestApp());
  t.after(() => server.close());
  const sameOrigin = await createTestClient(server.baseUrl).request("POST", "/api/state-change", undefined, {
    "x-forwarded-proto": "https",
    origin: server.baseUrl.replace("http://", "https://"),
    "sec-fetch-site": "same-origin",
  });
  assert.equal(sameOrigin.status, 200);
  assert.deepEqual(sameOrigin.json(), { ok: true });

  const crossSite = await createTestClient(server.baseUrl).request("POST", "/api/state-change", undefined, {
    "x-forwarded-proto": "https",
    origin: "https://attacker.example",
    "sec-fetch-site": "cross-site",
  });
  assert.equal(crossSite.status, 403);
  assert.deepEqual(crossSite.json(), { error: "Cross-site request blocked" });
});

test("unknown API routes return JSON with the expected security headers", async (t) => {
  const app = express();
  app.use(applySecurityHeaders);
  app.use((req, res) => handleStaticFallback(req, res, "/app/public"));
  const server = await startTestServer(app);
  t.after(() => server.close());

  const response = await createTestClient(server.baseUrl).request("GET", "/api/not-a-route");
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
  assert.deepEqual(response.json(), { error: "API route not found" });
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("permissions-policy"), "camera=(self), microphone=(self), geolocation=()");
});
