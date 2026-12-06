import assert from "node:assert/strict";
import test from "node:test";
import type { Express, Response } from "express";
import { registerChatRoutes } from "./routes";
import type { IChatStorage } from "./storage";

type Handler = (req: any, res: Response) => Promise<unknown> | unknown;

function buildRouter() {
  const routes = new Map<string, Handler>();
  const app = {
    get(path: string, ...handlers: Handler[]) {
      routes.set(`GET ${path}`, handlers.at(-1)!);
      return app;
    },
    post(path: string, ...handlers: Handler[]) {
      routes.set(`POST ${path}`, handlers.at(-1)!);
      return app;
    },
    patch(path: string, ...handlers: Handler[]) {
      routes.set(`PATCH ${path}`, handlers.at(-1)!);
      return app;
    },
    delete(path: string, ...handlers: Handler[]) {
      routes.set(`DELETE ${path}`, handlers.at(-1)!);
      return app;
    },
  } as unknown as Express;
  return { app, routes };
}

function responseRecorder() {
  let statusCode = 200;
  let body: unknown;
  let sent = false;
  const response = {
    status(code: number) {
      statusCode = code;
      return response;
    },
    json(value: unknown) {
      body = value;
      return response;
    },
    send() {
      sent = true;
      return response;
    },
    setHeader() {
      return response;
    },
    write() {
      return true;
    },
    end() {
      return response;
    },
  } as unknown as Response;
  return { response, get statusCode() { return statusCode; }, get body() { return body; }, get sent() { return sent; } };
}

function request(userId: string, params: Record<string, string> = {}, body: unknown = {}) {
  return { params, body, session: { userId }, get() { return undefined; } };
}

function fakeStorage(): IChatStorage {
  const conversation = {
    id: 7,
    userId: "user-a",
    title: "A's private chat",
    createdAt: new Date(),
  };
  const message = {
    id: 1,
    conversationId: 7,
    role: "user",
    content: "private",
    createdAt: new Date(),
  };
  return {
    async getConversation(id, userId) {
      return id === conversation.id && userId === conversation.userId ? conversation : undefined;
    },
    async getAllConversations(userId) {
      return userId === conversation.userId ? [conversation] : [];
    },
    async createConversation(title, userId) {
      return { ...conversation, title, userId };
    },
    async updateConversation(id, userId, title) {
      return id === conversation.id && userId === conversation.userId ? { ...conversation, title } : undefined;
    },
    async deleteConversation(id, userId) {
      return id === conversation.id && userId === conversation.userId;
    },
    async getMessagesByConversation(id, userId) {
      return id === conversation.id && userId === conversation.userId ? [message] : [];
    },
    async createMessage(id, userId, role, content) {
      return id === conversation.id && userId === conversation.userId
        ? { ...message, role, content }
        : undefined;
    },
  };
}

test("synthetic second user cannot list, read, message, rename, or delete another user's conversation", async () => {
  const { app, routes } = buildRouter();
  const budgetChecker = async () => ({ allowed: true as const, requestCount: 1, costMicros: 1 });
  const openaiClient = {
    chat: {
      completions: {
        async create() {
          return (async function* () {
            yield { choices: [{ delta: { content: "safe response" } }] };
          })();
        },
      },
    },
  };
  registerChatRoutes(app, fakeStorage(), budgetChecker, openaiClient);

  const cases: Array<[string, string]> = [
    ["GET", "/api/conversations"],
    ["GET", "/api/conversations/:id"],
    ["POST", "/api/conversations/:id/messages"],
    ["PATCH", "/api/conversations/:id"],
    ["DELETE", "/api/conversations/:id"],
  ];

  const listResult = responseRecorder();
  await routes.get("GET /api/conversations")!(request("user-b"), listResult.response);
  assert.deepEqual(listResult.body, []);

  const readResult = responseRecorder();
  await routes.get("GET /api/conversations/:id")!(request("user-b", { id: "7" }), readResult.response);
  assert.equal(readResult.statusCode, 404);
  assert.deepEqual(readResult.body, { error: "Conversation not found" });

  const messageResult = responseRecorder();
  await routes.get("POST /api/conversations/:id/messages")!(request("user-b", { id: "7" }, { content: "attack" }), messageResult.response);
  assert.equal(messageResult.statusCode, 404);

  const updateResult = responseRecorder();
  await routes.get("PATCH /api/conversations/:id")!(request("user-b", { id: "7" }, { title: "stolen" }), updateResult.response);
  assert.equal(updateResult.statusCode, 404);

  const deleteResult = responseRecorder();
  await routes.get("DELETE /api/conversations/:id")!(request("user-b", { id: "7" }), deleteResult.response);
  assert.equal(deleteResult.statusCode, 404);
  assert.equal(deleteResult.sent, false);

  assert.equal(cases.length, 5);
});

test("owner can list, read, rename, message, and delete their own conversation", async () => {
  const { app, routes } = buildRouter();
  const budgetChecker = async () => ({ allowed: true as const, requestCount: 1, costMicros: 1 });
  const openaiClient = {
    chat: {
      completions: {
        async create() {
          return (async function* () {
            yield { choices: [{ delta: { content: "safe response" } }] };
          })();
        },
      },
    },
  };
  registerChatRoutes(app, fakeStorage(), budgetChecker, openaiClient);

  const listResult = responseRecorder();
  await routes.get("GET /api/conversations")!(request("user-a"), listResult.response);
  assert.equal((listResult.body as unknown[]).length, 1);

  const readResult = responseRecorder();
  await routes.get("GET /api/conversations/:id")!(request("user-a", { id: "7" }), readResult.response);
  assert.equal((readResult.body as any).messages.length, 1);

  const updateResult = responseRecorder();
  await routes.get("PATCH /api/conversations/:id")!(request("user-a", { id: "7" }, { title: "renamed" }), updateResult.response);
  assert.equal((updateResult.body as any).title, "renamed");

  const messageResult = responseRecorder();
  await routes.get("POST /api/conversations/:id/messages")!(request("user-a", { id: "7" }, { content: "hello" }), messageResult.response);
  assert.equal(messageResult.statusCode, 200);

  const deleteResult = responseRecorder();
  await routes.get("DELETE /api/conversations/:id")!(request("user-a", { id: "7" }), deleteResult.response);
  assert.equal(deleteResult.statusCode, 204);
  assert.equal(deleteResult.sent, true);
});

test("chat route stops before OpenAI when the durable budget denies a request", async () => {
  const { app, routes } = buildRouter();
  let aiCalled = false;
  const budgetChecker = async () => ({
    allowed: false as const,
    status: 429 as const,
    error: "daily limit reached",
  });
  const openaiClient = {
    chat: {
      completions: {
        async create() {
          aiCalled = true;
          return (async function* () {
            yield { choices: [{ delta: { content: "should not run" } }] };
          })();
        },
      },
    },
  };
  registerChatRoutes(app, fakeStorage(), budgetChecker, openaiClient);

  const result = responseRecorder();
  await routes.get("POST /api/conversations/:id/messages")!(
    request("user-a", { id: "7" }, { content: "hello" }),
    result.response,
  );
  assert.equal(result.statusCode, 429);
  assert.deepEqual(result.body, { error: "daily limit reached" });
  assert.equal(aiCalled, false);
});
