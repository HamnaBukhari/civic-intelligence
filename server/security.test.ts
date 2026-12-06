import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { applySecurityHeaders, csrfProtection, isSameOrigin } from "./security";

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

function requestWithHeaders(headers: Record<string, string>, method = "POST") {
  return {
    path: "/api/polls/1/vote",
    method,
    protocol: "https",
    get(name: string) {
      return headers[name.toLowerCase()];
    },
  } as unknown as Request;
}

test("CSRF protection permits same-origin state changes", () => {
  const req = requestWithHeaders({
    host: "gadsdenone.ai",
    origin: "https://gadsdenone.ai",
    "sec-fetch-site": "same-origin",
  });
  const recorder = responseRecorder();
  let called = false;

  csrfProtection(req, recorder.response, () => {
    called = true;
  });

  assert.equal(isSameOrigin(req, "https://gadsdenone.ai/path"), true);
  assert.equal(called, true);
  assert.equal(recorder.statusCode, 200);
});

test("CSRF protection rejects cross-site browser requests", () => {
  const req = requestWithHeaders({
    host: "gadsdenone.ai",
    origin: "https://attacker.example",
    "sec-fetch-site": "cross-site",
  });
  const recorder = responseRecorder();
  let called = false;

  csrfProtection(req, recorder.response, () => {
    called = true;
  });

  assert.equal(called, false);
  assert.equal(recorder.statusCode, 403);
  assert.deepEqual(recorder.body, { error: "Cross-site request blocked" });
});

test("CSRF protection does not interfere with safe reads", () => {
  const req = requestWithHeaders(
    {
      host: "gadsdenone.ai",
      origin: "https://attacker.example",
      "sec-fetch-site": "cross-site",
    },
    "GET",
  );
  const recorder = responseRecorder();
  let called = false;

  csrfProtection(req, recorder.response, () => {
    called = true;
  });

  assert.equal(called, true);
  assert.equal(recorder.statusCode, 200);
});

test("security headers are applied to every response", () => {
  const headers = new Map<string, string>();
  const res = {
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return res;
    },
  } as unknown as Response;
  let called = false;
  applySecurityHeaders({} as Request, res, () => {
    called = true;
  });

  assert.equal(called, true);
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headers.get("X-Frame-Options"), "SAMEORIGIN");
  assert.equal(headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(headers.get("Permissions-Policy"), "camera=(self), microphone=(self), geolocation=()");
});
