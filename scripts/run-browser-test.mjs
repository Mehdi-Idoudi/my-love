import { spawn } from "node:child_process";

const children = [];
function start(args, env = {}) {
  const child = spawn(process.execPath, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  children.push(child);
  child.stdout.on("data", (data) => process.stdout.write(data));
  child.stderr.on("data", (data) => process.stderr.write(data));
  return child;
}
async function waitFor(url) {
  for (let i = 0; i < 120; i++) {
    try { await fetch(url); return; } catch { await new Promise((resolve) => setTimeout(resolve, 250)); }
  }
  throw new Error("Server did not start: " + url);
}
try {
  start(["--import", "tsx", "server/index.ts"], { GAME_PORT: "2567" });
  start(["node_modules/next/dist/bin/next", "start", "--port", "3011", "--hostname", "127.0.0.1"]);
  await Promise.all([waitFor("http://127.0.0.1:2567"), waitFor("http://127.0.0.1:3011")]);
  process.env.WEB_URL = "http://127.0.0.1:3011";
  await import("./test-multiplayer-browser.mjs");
} finally {
  for (const child of children) child.kill();
}
