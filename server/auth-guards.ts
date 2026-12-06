import type { Request, Response, NextFunction } from "express";

type SessionLike = { userId?: string } | undefined;

export function getSessionUserId(req: Request): string | undefined {
  const session = (req as Request & { session?: SessionLike }).session;
  return typeof session?.userId === "string" && session.userId.length > 0
    ? session.userId
    : undefined;
}

export function hasAuthenticatedSession(session: SessionLike): boolean {
  return typeof session?.userId === "string" && session.userId.length > 0;
}

export function hasAdminRole(user: { role?: string } | null | undefined): boolean {
  return user?.role === "admin";
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!hasAuthenticatedSession((req as Request & { session?: SessionLike }).session)) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

export function createRequireAdmin(
  getUser: (userId: string) => Promise<{ role?: string } | undefined>,
) {
  return async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    const userId = getSessionUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const user = await getUser(userId);
    if (!hasAdminRole(user)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }

    next();
  };
}
