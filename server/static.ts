import express, { type Express } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("/{*path}", (req, res) => {
    handleStaticFallback(req, res, distPath);
  });
}

export function isApiPath(requestPath: string): boolean {
  return requestPath === "/api" || requestPath.startsWith("/api/");
}

export function handleStaticFallback(
  req: { path: string },
  res: { status: (code: number) => { json: (body: unknown) => unknown }; sendFile: (file: string) => unknown },
  distPath: string,
): void {
  if (isApiPath(req.path)) {
    res.status(404).json({ error: "API route not found" });
    return;
  }
  res.sendFile(path.resolve(distPath, "index.html"));
}
