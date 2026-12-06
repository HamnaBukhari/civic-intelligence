import type { Express, NextFunction, Request, Response } from "express";

export function registerErrorHandler(app: Express): void {
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = status >= 500 ? "Internal server error" : "Request could not be completed";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ error: message });
  });
}
