import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import {
  createRequireAdmin,
  hasAdminRole,
  hasAuthenticatedSession,
  requireAuth,
} from "./auth-guards";

function responseRecorder() {
  let statusCode = 200;
  let body: unknown;
  const response = {
    status(code: number) {
      statusCode = code;
      return response;
    },
    json(value: unknown) {
      body = value;
      return response;
    },
  } as unknown as Response;

  return {
    response,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

test("authentication guard rejects requests without a session user", () => {
  assert.equal(hasAuthenticatedSession(undefined), false);
  assert.equal(hasAuthenticatedSession({}), false);

  const recorder = responseRecorder();
  let called = false;
  requireAuth(
    { session: {} } as unknown as Request,
    recorder.response,
    () => {
      called = true;
    },
  );

  assert.equal(recorder.statusCode, 401);
  assert.deepEqual(recorder.body, { error: "Authentication required" });
  assert.equal(called, false);
});

test("authentication guard allows a populated session", () => {
  const recorder = responseRecorder();
  let called = false;
  requireAuth(
    { session: { userId: "user-1" } } as unknown as Request,
    recorder.response,
    () => {
      called = true;
    },
  );

  assert.equal(called, true);
  assert.equal(recorder.statusCode, 200);
});

test("authorization guard permits admins and rejects ordinary users", async () => {
  assert.equal(hasAdminRole({ role: "admin" }), true);
  assert.equal(hasAdminRole({ role: "user" }), false);
  assert.equal(hasAdminRole(undefined), false);

  const requireAdmin = createRequireAdmin(async (userId) =>
    userId === "admin-1" ? { role: "admin" } : { role: "user" },
  );

  const adminRecorder = responseRecorder();
  let adminNext = false;
  await requireAdmin(
    { session: { userId: "admin-1" } } as unknown as Request,
    adminRecorder.response,
    () => {
      adminNext = true;
    },
  );
  assert.equal(adminNext, true);

  const userRecorder = responseRecorder();
  let userNext = false;
  await requireAdmin(
    { session: { userId: "user-1" } } as unknown as Request,
    userRecorder.response,
    () => {
      userNext = true;
    },
  );
  assert.equal(userRecorder.statusCode, 403);
  assert.deepEqual(userRecorder.body, { error: "Admin access required" });
  assert.equal(userNext, false);
});
