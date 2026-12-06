import type { Express, Request, Response } from "express";

type ReadinessCheck = () => Promise<unknown>;

export function registerHealthRoutes(app: Express, readinessCheck: ReadinessCheck): void {
  app.get("/healthz", (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ status: "ok" });
  });

  app.get("/readyz", async (_req: Request, res: Response) => {
    try {
      await readinessCheck();
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ status: "ready" });
    } catch {
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({ status: "not_ready" });
    }
  });
}
