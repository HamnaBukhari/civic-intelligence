import assert from "node:assert/strict";
import test from "node:test";
import { AI_BUDGETS } from "./ai-usage";

test("AI budgets have both request and estimated-cost ceilings", () => {
  for (const budget of Object.values(AI_BUDGETS)) {
    assert.ok(budget.maxRequests > 0);
    assert.ok(budget.maxCostMicros > 0);
    assert.ok(budget.estimatedCostMicros > 0);
    assert.ok(budget.estimatedCostMicros <= budget.maxCostMicros);
  }
});

test("durable budget scopes keep expensive features separate", () => {
  assert.notEqual(AI_BUDGETS.chat, AI_BUDGETS.research);
  assert.notEqual(AI_BUDGETS.jobPlan, AI_BUDGETS.interviewAnswer);
  assert.equal(AI_BUDGETS.jobPlan.maxRequests, 5);
  assert.equal(AI_BUDGETS.interviewAnswer.maxRequests, 60);
});
