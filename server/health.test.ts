import assert from "node:assert/strict";
import test from "node:test";
import type { Express, Response } from "express";
import { registerHealthRoutes } from "./health";

type Handler = (req: any, res: Response) => unknown;

function registeredHandlers(readinessCheck: () => Promise<unknown>) {
  const handlers = new Map<string, Handler>();
  const app = {
    get(path: string, handler: Handler) {
      handlers.set(path, handler);
      return app;
    },
  } as unknown as Express;
  registerHealthRoutes(app, readinessCheck);
  return handlers;
}

function recorder() {
  let statusCode = 200;
  let body: unknown;
  const headers = new Map<string, string>();
  const res = {
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(value: unknown) {
      body = value;
      return res;
    },
  } as unknown as Response;
  return { res, get statusCode() { return statusCode; }, get body() { return body; }, headers };
}

test("health endpoint returns machine-readable JSON", async () => {
  const handlers = registeredHandlers(async () => {});
  const result = recorder();
  await handlers.get("/healthz")!({}, result.res);
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, { status: "ok" });
  assert.equal(result.headers.get("Cache-Control"), "no-store");
});

test("readiness endpoint reports database failures as 503 JSON", async () => {
  const handlers = registeredHandlers(async () => {
    throw new Error("database details stay server-side");
  });
  const result = recorder();
  await handlers.get("/readyz")!({}, result.res);
  assert.equal(result.statusCode, 503);
  assert.deepEqual(result.body, { status: "not_ready" });
});
