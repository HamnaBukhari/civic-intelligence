import assert from "node:assert/strict";
import express from "express";
import session from "express-session";
import test from "node:test";
import { csrfProtection } from "../../security";
import { createTestClient, startTestServer } from "../../test-support/http";
import { createTestDatabase } from "../../test-support/postgres";
import { registerChatRoutes } from "./routes";
import { createChatStorage } from "./storage";

const allowedBudget = async () => ({
  allowed: true as const,
  requestCount: 1,
  costMicros: 1,
});

function createChatTestApp(storage: ReturnType<typeof createChatStorage>) {
  const app = express();
  app.use(
    session({
      secret: "chat-integration-test-secret",
      resave: false,
      saveUninitialized: false,
    }),
  );
  app.use(express.json());
  app.use(csrfProtection);

  // This test-only endpoint issues a real signed express-session cookie.
  // Production authentication routes are intentionally not replaced.
  app.post("/__test/login", (req, res) => {
    req.session.userId = String(req.body.userId);
    res.sendStatus(204);
  });

  const openaiClient = {
    chat: {
      completions: {
        async create() {
          return (async function* () {
            yield { choices: [{ delta: { content: "integration response" } }] };
          })();
        },
      },
    },
  };
  registerChatRoutes(app, storage, allowedBudget, openaiClient);
  return app;
}

test("real session middleware and Drizzle storage isolate two users", async (t) => {
  const fixture = await createTestDatabase();
  t.after(() => fixture.close());

  await fixture.pool.query("INSERT INTO users (id) VALUES ('user-a'), ('user-b')");
  const storage = createChatStorage(fixture.database);
  const conversation = await storage.createConversation("A private chat", "user-a");
  await storage.createMessage(conversation.id, "user-a", "user", "private seed");

  const server = await startTestServer(createChatTestApp(storage));
  t.after(() => server.close());

  const signedOut = createTestClient(server.baseUrl);
  const signedOutCases = [
    ["GET", "/api/conversations"],
    ["GET", `/api/conversations/${conversation.id}`],
    ["POST", "/api/conversations", { title: "new" }],
    ["PATCH", `/api/conversations/${conversation.id}`, { title: "changed" }],
    ["DELETE", `/api/conversations/${conversation.id}`],
    ["POST", `/api/conversations/${conversation.id}/messages`, { content: "blocked" }],
  ] as const;

  for (const [method, path, body] of signedOutCases) {
    const response = await signedOut.request(method, path, body);
    assert.equal(response.status, 401, `${method} ${path} should require a signed-in session`);
  }

  const userA = createTestClient(server.baseUrl);
  assert.equal((await userA.request("POST", "/__test/login", { userId: "user-a" })).status, 204);
  const ownerList = await userA.request("GET", "/api/conversations");
  assert.equal(ownerList.status, 200);
  assert.equal(ownerList.json<any[]>().length, 1);

  const ownerRead = await userA.request("GET", `/api/conversations/${conversation.id}`);
  assert.equal(ownerRead.status, 200);
  assert.equal(ownerRead.json<any>().messages.length, 1);

  const ownerRename = await userA.request(
    "PATCH",
    `/api/conversations/${conversation.id}`,
    { title: "renamed by owner" },
  );
  assert.equal(ownerRename.status, 200);
  assert.equal(ownerRename.json<any>().title, "renamed by owner");

  const ownerMessage = await userA.request(
    "POST",
    `/api/conversations/${conversation.id}/messages`,
    { content: "owner message" },
  );
  assert.equal(ownerMessage.status, 200);
  assert.match(ownerMessage.text, /integration response/);

  const persistedMessages = await storage.getMessagesByConversation(conversation.id, "user-a");
  assert.equal(persistedMessages.length, 3);

  const userB = createTestClient(server.baseUrl);
  assert.equal((await userB.request("POST", "/__test/login", { userId: "user-b" })).status, 204);

  const otherList = await userB.request("GET", "/api/conversations");
  assert.deepEqual(otherList.json<any[]>(), []);

  const otherRead = await userB.request("GET", `/api/conversations/${conversation.id}`);
  assert.equal(otherRead.status, 404);

  const otherMessage = await userB.request(
    "POST",
    `/api/conversations/${conversation.id}/messages`,
    { content: "cross-account write" },
  );
  assert.equal(otherMessage.status, 404);

  const otherRename = await userB.request(
    "PATCH",
    `/api/conversations/${conversation.id}`,
    { title: "cross-account rename" },
  );
  assert.equal(otherRename.status, 404);

  const otherDelete = await userB.request("DELETE", `/api/conversations/${conversation.id}`);
  assert.equal(otherDelete.status, 404);

  const ownerDelete = await userA.request("DELETE", `/api/conversations/${conversation.id}`);
  assert.equal(ownerDelete.status, 204);
  assert.equal((await storage.getConversation(conversation.id, "user-a")), undefined);
});
