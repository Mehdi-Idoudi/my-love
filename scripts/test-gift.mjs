import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium, devices } from "playwright";

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "3016", "--hostname", "127.0.0.1"],
  { stdio: ["ignore", "pipe", "pipe"] });
const game = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
  env: { ...process.env, GAME_PORT: "2567" }, stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
let gameOutput = "";
game.stdout.on("data", (data) => { gameOutput += String(data); });
game.stderr.on("data", (data) => { gameOutput += String(data); });
server.stdout.on("data", (data) => { output += String(data); });
server.stderr.on("data", (data) => { output += String(data); });
let browser;
try {
  for (let i = 0; i < 120 && (!output.includes("Ready in") || !gameOutput.includes("Colyseus listening")); i++) await new Promise((r) => setTimeout(r, 250));
  assert.ok(output.includes("Ready in"), output);
  assert.ok(gameOutput.includes("Colyseus listening"), gameOutput);
  const executablePath = [process.env.BROWSER_EXECUTABLE_PATH, "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"]
    .find((p) => p && existsSync(p));
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const mobile = await browser.newContext({ ...devices["Pixel 7"] });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pages = [];
  for (const [context, path, name] of [[mobile, "/", "Ioana"], [desktop, "/mehdi", "Mehdi"]]) {
    const letterHeading = name === "Ioana" ? "To my dearest Ioana, my soulmate ♡" : "Dear Mehdi,";
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3016" + path);
    await page.getByRole("heading", { name: "Hello, " + name }).waitFor();
    await page.locator("audio").waitFor({ state: "attached" });
    assert.match(await page.locator("audio").getAttribute("src"), /\/lettersong\//);
    await page.waitForFunction(() => {
      const audio = document.querySelector("audio");
      return !!audio && (audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA || audio.error !== null);
    }, null, { timeout: 20000 });
    assert.equal(await page.locator("audio").evaluate((audio) => audio.error?.message ?? null), null);
    assert.equal(await page.getByRole("navigation").count(), 0);
    if (process.env.GIFT_SCREENSHOTS) {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `gift-${name}-test.png`, fullPage: true });
    }
    await page.getByRole("button", { name: "Open your letter" }).click();
    await page.waitForFunction(() => {
      const audio = document.querySelector("audio");
      return !!audio && !audio.paused && audio.currentTime > 0;
    }, null, { timeout: 12000 });
    await page.getByRole("heading", { name: letterHeading }).waitFor();
    await page.getByRole("button", { name: "Show full letter" }).click();
    if (name === "Ioana") {
      await page.getByText("My love, there is a rare beauty in you that words can only approach, never quite capture. It lives in the tenderness of your heart, in the warmth of your smile, in the little expressions that make you unmistakably you. You have a way of making even the simplest moments feel worth keeping, as though life itself becomes a little more beautiful whenever you are part of it.", { exact: true }).first().waitFor();
      assert.equal(await page.getByLabel(/Page \d of 3/).count(), 1);
      await page.getByRole("button", { name: /Continue reading/ }).click();
      await page.getByRole("button", { name: /Continue reading/ }).click();
      await page.getByText("Your Mehdi ♡", { exact: true }).first().waitFor();
    } else {
      await page.getByRole("button", { name: /Continue reading/ }).click();
    }
    assert.equal(await page.getByRole("link", { name: /Continue to our game/ }).getAttribute("href"),
      `/play/DA7E01?as=${name.toLowerCase()}`);
    if (process.env.GIFT_SCREENSHOTS) {
      await page.waitForTimeout(850);
      await page.screenshot({ path: `letter-${name}-test.png`, fullPage: true });
    }
    await page.getByRole("button", { name: /Turn the letter over/ }).click();
    await page.getByRole("heading", { name: "For our stars" }).waitFor();
    await page.getByRole("button", { name: /Back to the letter/ }).click();
    await page.getByRole("heading", { name: letterHeading }).waitFor();
    pages.push(page);
    console.log(name + ": gift flow passed");
  }
  await pages[1].getByRole("link", { name: /Continue to our game/ }).click();
  const firstJoin = pages[1].getByRole("button", { name: /Join our world/ });
  await firstJoin.waitFor();
  assert.equal(await pages[1].locator("audio").count(), 1);
  await pages[1].waitForFunction(() => {
    const audio = document.querySelector("audio");
    return !!audio && !audio.paused && audio.currentTime > 0;
  }, null, { timeout: 12000 });
  await pages[1].waitForFunction(() => Array.from(document.querySelectorAll("button")).some((b) => b.textContent?.includes("Join our world") && !b.disabled));
  assert.equal(await firstJoin.isEnabled(), true);
  await firstJoin.click();
  await pages[1].getByRole("button", { name: "Map", exact: true }).waitFor({ timeout: 90000 });
  assert.equal(await pages[1].locator("audio").count(), 0);
  await pages[0].getByRole("link", { name: /Continue to our game/ }).click();
  for (const page of [pages[0]]) {
    const join = page.getByRole("button", { name: /Join our world/ });
    await join.waitFor();
    await page.getByText("Both hearts are connected.", { exact: true }).waitFor({ timeout: 15000 });
    if (page === pages[0]) await join.click();
    await page.getByRole("button", { name: "Map", exact: true }).waitFor({ timeout: 90000 });
    assert.equal(await page.locator("audio").count(), 0);
    assert.ok(page.url().includes("/play/DA7E01"));
  }
  const playMusic = pages[1].getByRole("button", { name: "Play music for both players" });
  await playMusic.click();
  await pages[0].getByRole("button", { name: "Pause music for both players" }).waitFor();
  await pages[1].getByRole("button", { name: "Pause music for both players" }).waitFor();
  await pages[0].getByRole("button", { name: "Next song" }).click();
  await pages[1].getByText("Love Story", { exact: true }).waitFor();
  await pages[0].getByText("Love Story", { exact: true }).waitFor();
  await pages[1].getByRole("button", { name: "Next song" }).click();
  await pages[0].getByText("Hijo de la Luna", { exact: true }).waitFor();
  await pages[1].getByText("Hijo de la Luna", { exact: true }).waitFor();
  for (const page of pages) await page.getByRole("button", { name: /Chat/ }).click();
  await pages[1].getByRole("textbox", { name: "Message" }).fill("Hello, my love!");
  await pages[1].getByRole("button", { name: "Send" }).click();
  await pages[0].getByRole("log").getByText("Hello, my love!").waitFor();
  for (const page of pages) {
    await page.getByText("Hello, my love!", { exact: true }).nth(1).waitFor();
  }
  await pages[0].getByRole("textbox", { name: "Message" }).fill("Hello, Mehdi!");
  await pages[0].getByRole("button", { name: "Send" }).click();
  await pages[1].getByRole("log").getByText("Hello, Mehdi!").waitFor();
  console.log("Both players entered the shared game directly.");
} finally {
  await browser?.close();
  server.kill();
  game.kill();
}
