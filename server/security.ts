import type { Request, Response, NextFunction } from "express";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SAFE_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);

function requestOrigin(req: Request): string {
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProto || req.protocol;
  return `${protocol}://${req.get("host")}`;
}

export function isSameOrigin(req: Request, value: string): boolean {
  try {
    return new URL(value).origin === requestOrigin(req);
  } catch {
    return false;
  }
}

export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");

  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  next();
}

/**
 * Same-origin and Fetch Metadata checks protect browser state-changing API
 * requests without requiring changes to every existing frontend fetch call.
 * Requests from non-browser clients with no origin metadata remain compatible;
 * those clients should authenticate and use a same-origin Origin header when
 * operating through a browser-like session.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (!req.path.startsWith("/api") || !MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }

  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite && !SAFE_FETCH_SITES.has(fetchSite.toLowerCase())) {
    res.status(403).json({ error: "Cross-site request blocked" });
    return;
  }

  const origin = req.get("origin");
  if (origin && !isSameOrigin(req, origin)) {
    res.status(403).json({ error: "Cross-origin request blocked" });
    return;
  }

  const referer = req.get("referer");
  if (!origin && referer && !isSameOrigin(req, referer)) {
    res.status(403).json({ error: "Cross-origin request blocked" });
    return;
  }

  next();
}
