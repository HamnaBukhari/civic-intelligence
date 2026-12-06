import { createServer, type Server } from "node:http";
import type { Express } from "express";

export type TestResponse = {
  status: number;
  headers: Headers;
  text: string;
  json<T>(): T;
};

export async function startTestServer(app: Express): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    await closeServer(server);
    throw new Error("Test server did not expose a TCP address");
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => closeServer(server),
  };
}

export function createTestClient(baseUrl: string) {
  let cookie: string | undefined;

  return {
    async request(
      method: string,
      path: string,
      body?: unknown,
      headers: Record<string, string> = {},
    ): Promise<TestResponse> {
      const requestHeaders: Record<string, string> = { ...headers };
      if (body !== undefined) requestHeaders["content-type"] = "application/json";
      if (cookie) requestHeaders.cookie = cookie;

      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: requestHeaders,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const setCookie = response.headers.get("set-cookie");
      if (setCookie) cookie = setCookie.split(";")[0];
      const text = await response.text();

      return {
        status: response.status,
        headers: response.headers,
        text,
        json<T>() {
          return JSON.parse(text) as T;
        },
      };
    },
  };
}

async function closeServer(server: Server): Promise<void> {
  if (!server.listening) return;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}
