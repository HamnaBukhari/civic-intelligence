import { sql } from "drizzle-orm";
import { db as defaultDb } from "./db";

export type AiBudget = {
  maxRequests: number;
  maxCostMicros: number;
  estimatedCostMicros: number;
  label: string;
};

// Costs are conservative internal estimates, not provider invoices. They
// prevent unbounded spend and are enforced in PostgreSQL, so every instance
// shares the same per-user daily budget.
export const AI_BUDGETS = {
  chat: { maxRequests: 40, maxCostMicros: 2_000_000, estimatedCostMicros: 50_000, label: "chat requests" },
  research: { maxRequests: 20, maxCostMicros: 1_000_000, estimatedCostMicros: 50_000, label: "research requests" },
  tool: { maxRequests: 30, maxCostMicros: 1_500_000, estimatedCostMicros: 50_000, label: "AI tool requests" },
  jobPlan: { maxRequests: 5, maxCostMicros: 500_000, estimatedCostMicros: 100_000, label: "readiness plans" },
  interviewStart: { maxRequests: 5, maxCostMicros: 250_000, estimatedCostMicros: 50_000, label: "mock interviews" },
  interviewAnswer: { maxRequests: 60, maxCostMicros: 1_500_000, estimatedCostMicros: 25_000, label: "interview answers" },
  interviewScore: { maxRequests: 10, maxCostMicros: 500_000, estimatedCostMicros: 50_000, label: "interview scorings" },
  admin: { maxRequests: 20, maxCostMicros: 2_000_000, estimatedCostMicros: 100_000, label: "admin AI requests" },
  meeting: { maxRequests: 30, maxCostMicros: 5_000_000, estimatedCostMicros: 250_000, label: "meeting AI requests" },
} as const satisfies Record<string, AiBudget>;

export type AiBudgetScope = keyof typeof AI_BUDGETS;

export type AiBudgetResult =
  | { allowed: true; requestCount: number; costMicros: number }
  | { allowed: false; status: 429 | 503; error: string };

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Atomically consumes one request and its estimated cost. A database failure
 * fails closed so an outage cannot silently remove spending protection.
 */
export function createAiBudgetConsumer(database: typeof defaultDb = defaultDb) {
  return async function consumeAiBudget(
    userId: string,
    scope: AiBudgetScope,
    budget: AiBudget = AI_BUDGETS[scope],
  ): Promise<AiBudgetResult> {
    try {
      const day = utcDay();
      const result = await database.execute(sql`
        INSERT INTO ai_usage_daily
          (user_id, usage_day, scope, request_count, cost_micros, created_at, updated_at)
        VALUES
          (${userId}, ${day}, ${scope}, 1, ${budget.estimatedCostMicros}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (user_id, usage_day, scope)
        DO UPDATE SET
          request_count = ai_usage_daily.request_count + 1,
          cost_micros = ai_usage_daily.cost_micros + EXCLUDED.cost_micros,
          updated_at = CURRENT_TIMESTAMP
        WHERE ai_usage_daily.request_count < ${budget.maxRequests}
          AND ai_usage_daily.cost_micros + EXCLUDED.cost_micros <= ${budget.maxCostMicros}
        RETURNING request_count, cost_micros
      `);

      const rows = Array.isArray(result) ? result : (result as any).rows;
      const firstRow = rows?.[0] as
        | { request_count?: number; cost_micros?: number }
        | [number | undefined, number | undefined]
        | undefined;
      const row = Array.isArray(firstRow)
        ? { request_count: firstRow[0], cost_micros: firstRow[1] }
        : firstRow;
      if (!row) {
        return {
          allowed: false,
          status: 429,
          error: `You've reached today's limit for ${budget.label}. Please come back tomorrow.`,
        };
      }

      return {
        allowed: true,
        requestCount: Number(row.request_count ?? 0),
        costMicros: Number(row.cost_micros ?? 0),
      };
    } catch (error) {
      console.error("AI usage control unavailable:", error);
      return {
        allowed: false,
        status: 503,
        error: "AI service temporarily unavailable. Please try again later.",
      };
    }
  };
}

export const consumeAiBudget = createAiBudgetConsumer();
