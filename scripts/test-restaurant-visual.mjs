import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const preview = process.env.START_PREVIEW ? spawn(process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--port", "3014", "--hostname", "127.0.0.1"],
  { stdio: ["ignore", "pipe", "pipe"] }) : null;
const game = preview ? spawn(process.execPath, ["--import", "tsx", "server/index.ts"],
  { env: { ...process.env, GAME_PORT: "2567" }, stdio: ["ignore", "pipe", "pipe"] }) : null;
const base = preview ? "http://127.0.0.1:3014" : process.env.WEB_URL || "http://localhost:3000";
if (preview) {
  let output = "";
  let gameOutput = "";
  game?.stdout.on("data", (data) => { gameOutput += String(data); });
  game?.stderr.on("data", (data) => { gameOutput += String(data); });
  preview.stdout.on("data", (data) => { output += String(data); });
  preview.stderr.on("data", (data) => { output += String(data); });
  for (let i = 0; i < 120 && (!output.includes("Ready in") || !gameOutput.includes("Colyseus listening")); i++) await new Promise((resolve) => setTimeout(resolve, 250));
  if (!output.includes("Ready in") || !gameOutput.includes("Colyseus listening")) {
    preview.kill(); game?.kill(); throw new Error("Preview failed to start: " + output + gameOutput);
  }
}
const candidates = [process.env.BROWSER_EXECUTABLE_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].filter(Boolean);
const executablePath = candidates.find((path) => existsSync(path));
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const guest = await browser.newPage();
try {
  await page.goto(base + "/rooms/create");
  await page.getByLabel("Your display name").fill("Café host");
  await page.getByRole("button", { name: "Create room" }).click();
  await page.getByRole("heading", { name: "Waiting room." }).waitFor();
  const code = (await page.locator(".room-code-box strong").textContent()).trim();
  await guest.goto(base + "/rooms/join");
  await guest.getByLabel("Your display name").fill("Café guest");
  await guest.getByLabel("Room code", { exact: true }).fill(code);
  await guest.getByRole("button", { name: "Join room" }).click();
  await guest.getByRole("heading", { name: "Waiting room." }).waitFor();
  await page.getByRole("button", { name: "I'm ready" }).click();
  await guest.getByRole("button", { name: "I'm ready" }).click();
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("main").getByRole("link", { name: "Explore city", exact: true }).click();
  await page.getByRole("button", { name: "Map", exact: true }).waitFor({ timeout: 90000 });
  await page.getByRole("button", { name: "Map", exact: true }).click();
  const marker = page.locator("svg.city-map > g").first();
  async function position() {
    const transform = await marker.getAttribute("transform");
    const match = transform?.match(/translate\(([\d.-]+) ([\d.-]+)\)/);
    assert.ok(match);
    return { x: Number(match[1]) / 2 - 30, z: Number(match[2]) / 2 - 36 };
  }
  async function go(x, z) {
    const held = new Set();
    const deadline = Date.now() + 90000;
    try {
      while (Date.now() < deadline) {
        const p = await position(), dx = x - p.x, dz = z - p.z;
        if (Math.hypot(dx, dz) < 0.4) return;
        const next = new Set();
        if (Math.abs(dx) > 0.23) next.add(dx > 0 ? "d" : "a");
        if (Math.abs(dz) > 0.23) next.add(dz > 0 ? "s" : "w");
        for (const key of held) if (!next.has(key)) { await page.keyboard.up(key); held.delete(key); }
        for (const key of next) if (!held.has(key)) { await page.keyboard.down(key); held.add(key); }
        await page.waitForTimeout(100);
      }
      throw new Error("Could not reach café waypoint " + JSON.stringify(await position()));
    } finally { for (const key of held) await page.keyboard.up(key); }
  }
  for (const [x, z] of [[-3.2, 18], [-3.2, -25], [-0.75, -29.4], [-1.2, -30.5]]) await go(x, z);
  await page.getByRole("button", { name: "Café Bellune" }).click();
  await page.getByRole("button", { name: /Sit at table 2/i }).click();
  await page.getByRole("button", { name: "Order for the table" }).waitFor();
  await page.getByRole("button", { name: "Order for the table" }).click();
  await page.getByRole("button", { name: "Take a bite" }).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Take a bite" }).click();
  if (process.env.RESTAURANT_SCREENSHOT) await page.screenshot({ path: process.env.RESTAURANT_SCREENSHOT });
  await page.getByRole("button", { name: "Stand up", exact: true }).last().click();
  console.log("Café browser navigation, seating and ordering passed.");
} finally { await browser.close(); preview?.kill(); game?.kill(); }
