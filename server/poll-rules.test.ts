import assert from "node:assert/strict";
import test from "node:test";
import { validatePollVote } from "./poll-rules";

const openPoll = { status: "open", options: ["Yes", "No"] };

test("critical poll workflow accepts a valid option", () => {
  assert.deepEqual(validatePollVote(openPoll, 1), { ok: true });
});

test("critical poll workflow rejects invalid option indexes", () => {
  assert.equal(validatePollVote(openPoll, -1).ok, false);
  assert.equal(validatePollVote(openPoll, 2).ok, false);
});

test("critical poll workflow rejects closed polls", () => {
  assert.deepEqual(
    validatePollVote({ ...openPoll, status: "closed" }, 0),
    {
      ok: false,
      status: 409,
      error: "This poll is closed and no longer accepting votes",
    },
  );
});
