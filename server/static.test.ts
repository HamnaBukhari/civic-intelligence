import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { handleStaticFallback } from "./static";

function responseRecorder() {
  let statusCode = 200;
  let body: unknown;
  let sentFile: string | undefined;
  const response = {
    status(code: number) {
      statusCode = code;
      return response;
    },
    json(value: unknown) {
      body = value;
      return response;
    },
    sendFile(file: string) {
      sentFile = file;
      return response;
    },
  };
  return { response, get statusCode() { return statusCode; }, get body() { return body; }, get sentFile() { return sentFile; } };
}

test("unknown API paths return JSON instead of the SPA shell", () => {
  const result = responseRecorder();
  handleStaticFallback({ path: "/api/does-not-exist" }, result.response, "/app/public");
  assert.equal(result.statusCode, 404);
  assert.deepEqual(result.body, { error: "API route not found" });
  assert.equal(result.sentFile, undefined);
});

test("non-API client-side routes still receive the SPA shell", () => {
  const result = responseRecorder();
  handleStaticFallback({ path: "/community" }, result.response, "/app/public");
  assert.equal(result.statusCode, 200);
  assert.equal(result.sentFile, path.resolve("/app/public/index.html"));
});
