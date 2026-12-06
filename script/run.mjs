// Keep the same startup commands on Windows, macOS, and Linux.
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (mode !== "development" && mode !== "production") {
  throw new Error("Expected development or production mode");
}
const args = mode === "development"
  ? ["--import", "tsx", "server/index.ts"]
  : ["dist/index.cjs"];
const child = spawn(process.execPath, args, {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: mode },
});
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
