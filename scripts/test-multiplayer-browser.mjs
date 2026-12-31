import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, devices } from "playwright";

const candidates = [
  process.env.BROWSER_EXECUTABLE_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
].filter(Boolean);
const executablePath = candidates.find((path) => existsSync(path));
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const mobile = await browser.newContext({ ...devices["Pixel 7"] });
const base = process.env.WEB_URL || "http://localhost:3011";
const host = await desktop.newPage(), guest = await mobile.newPage();
const errors = [];
for (const page of [host, guest]) page.on("pageerror", (error) => errors.push(error.message));
try {
  await host.goto(base + "/rooms/create");
  await host.getByLabel("Your display name").fill("Desktop host");
  await host.getByRole("button", { name: "Create room" }).click();
  await host.getByRole("heading", { name: "Waiting room." }).waitFor({ timeout: 30000 });
  const code = (await host.locator(".room-code-box strong").textContent()).trim();
  await guest.goto(base + "/rooms/join");
  await guest.getByLabel("Your display name").fill("Mobile guest");
  await guest.getByLabel("Room code", { exact: true }).fill(code);
  await guest.getByRole("button", { name: "Join room" }).click();
  await guest.getByRole("heading", { name: "Waiting room." }).waitFor();
  await host.getByText("Mobile guest", { exact: true }).waitFor();
  await host.getByRole("button", { name: "I'm ready" }).click();
  await guest.getByRole("button", { name: "I'm ready" }).click();
  for (const page of [host, guest]) {
    await page.getByRole("link", { name: "Continue" }).click();
    await page.getByRole("main").getByRole("link", { name: "Explore city", exact: true }).click();
    await page.getByRole("button", { name: "Map", exact: true }).waitFor({ timeout: 90000 });
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await page.getByTestId("partner-map-marker").waitFor({ state: "visible" });
  }
  await host.getByRole("button", { name: "Together", exact: true }).click();
  await host.getByRole("button", { name: "Take a selfie" }).click();
  await guest.getByRole("button", { name: "Accept", exact: true }).click();
  for (const page of [host, guest]) {
    await page.getByRole("link", { name: "Save photo" }).waitFor({ timeout: 30000 });
    if (process.env.DEBUG_COUPLE_SCREENSHOT) {
      const download = page.waitForEvent("download");
      await page.getByRole("link", { name: "Save photo" }).click();
      await (await download).saveAs(page === host ? "desktop-selfie-test.png" : "mobile-selfie-test.png");
    }
    await page.getByRole("button", { name: "Dismiss selfie" }).click();
  }
  await host.getByRole("complementary", { name: "Together interactions" }).waitFor({ state: "hidden", timeout: 30000 });
  const mobileMarker = guest.getByTestId("partner-map-marker");
  const beforeDesktop = await mobileMarker.getAttribute("transform");
  const hostLocal = host.locator("svg.city-map > g").first();
  const beforeLocal = await hostLocal.getAttribute("transform");
  await host.bringToFront();
  await host.keyboard.down("w");
  await host.waitForTimeout(3000);
  await host.keyboard.up("w");
  await guest.bringToFront();
  assert.notEqual(await hostLocal.getAttribute("transform"), beforeLocal);
  await guest.waitForFunction((before) => document.querySelector('[data-testid="partner-map-marker"]')?.getAttribute("transform") !== before, beforeDesktop);

  await host.waitForTimeout(1200);
  const desktopMarker = host.getByTestId("partner-map-marker");
  const beforeMobile = await desktopMarker.getAttribute("transform");
  const joystick = guest.locator(".city-joystick");
  const box = await joystick.boundingBox();
  assert.ok(box);
  const cdp = await mobile.newCDPSession(guest);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - 40 }] });
  await guest.waitForTimeout(900);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await host.waitForFunction((before) => document.querySelector('[data-testid="partner-map-marker"]')?.getAttribute("transform") !== before, beforeMobile);
  await guest.reload();
  await guest.getByRole("button", { name: "Map", exact: true }).waitFor({ timeout: 90000 });
  await guest.getByRole("button", { name: "Map", exact: true }).click();
  await guest.getByTestId("partner-map-marker").waitFor({ state: "visible" });
  assert.deepEqual(errors, []);
  console.log("Desktop keyboard and mobile-emulated touch movement replicated in separate browser contexts.");
} finally {
  if (process.env.DEBUG_BROWSER) {
    await host.screenshot({ path: "desktop-test.png" }).catch(() => {});
    await guest.screenshot({ path: "mobile-test.png" }).catch(() => {});
    console.log("Page errors", errors);
  }
  await browser.close();
}
