import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const children = [];
function start(args, env = {}) {
  const child = spawn(process.execPath, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  children.push(child);
  let output = "";
  child.stdout.on("data", (data) => { output += String(data); });
  child.stderr.on("data", (data) => { output += String(data); });
  return () => output;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let browser;
try {
  const web = start(["node_modules/next/dist/bin/next", "start", "--port", "3015", "--hostname", "127.0.0.1"]);
  const game = start(["--import", "tsx", "server/index.ts"], { GAME_PORT: "2567" });
  for (let i = 0; i < 120 && (!web().includes("Ready in") || !game().includes("Colyseus listening")); i++) await sleep(250);
  assert.ok(web().includes("Ready in"), web()); assert.ok(game().includes("Colyseus listening"), game());
  const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
  const executablePath = [process.env.BROWSER_EXECUTABLE_PATH, edge].find((p) => p && existsSync(p));
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true,
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const host = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const guest = await browser.newPage();
  const base = "http://127.0.0.1:3015";
  await host.goto(base + "/rooms/create");
  await host.getByLabel("Your display name").fill("Host");
  await host.getByRole("button", { name: "Create room" }).click();
  await host.getByRole("heading", { name: "Waiting room." }).waitFor();
  const code = (await host.locator(".room-code-box strong").textContent()).trim();
  await guest.goto(base + "/rooms/join");
  await guest.getByLabel("Your display name").fill("Guest");
  await guest.getByLabel("Room code", { exact: true }).fill(code);
  await guest.getByRole("button", { name: "Join room" }).click();
  await guest.getByRole("heading", { name: "Waiting room." }).waitFor();
  await host.getByRole("button", { name: "I'm ready" }).click();
  await guest.getByRole("button", { name: "I'm ready" }).click();
  await host.getByRole("link", { name: "Continue" }).click();
  await host.getByRole("main").getByRole("link", { name: "Explore city", exact: true }).click();
  await host.getByRole("button", { name: "Map", exact: true }).waitFor({ timeout: 90000 });
  await host.keyboard.down("a");
  try { await host.getByRole("button", { name: "Explore destinations" }).waitFor({ timeout: 30000 }); }
  finally { await host.keyboard.up("a"); }
  for (const [name, id] of [["Jardin des Sources", "park"], ["Mirage Bay", "beach"], ["Cinéma Lumière", "cinema"], ["Bellune Fair", "fair"]]) {
    await host.getByRole("button", { name: "Explore destinations" }).click();
    await host.getByRole("button", { name: new RegExp(name) }).click();
    await host.getByRole("button", { name, exact: true }).waitFor({ timeout: 15000 });
    await sleep(1200);
    if (process.env.DESTINATION_SCREENSHOTS) await host.screenshot({ path: `${id}-location-test.png` });
    await host.getByRole("button", { name, exact: true }).click();
    await host.getByRole("button", { name: "Return to the square" }).click();
    await host.getByRole("button", { name: "Explore destinations" }).waitFor({ timeout: 15000 });
    console.log(id + ": browser travel and return passed");
  }
} finally {
  await browser?.close();
  for (const child of children) child.kill();
}
