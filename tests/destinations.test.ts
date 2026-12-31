import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { Client, type Room } from "@colyseus/sdk";
import { createCityWorld, canStand } from "../src/lib/city/world";
import { DESTINATIONS, destinationAt, type DestinationId } from "../src/lib/locations";
import type { RoomView } from "../src/lib/networking/contracts";

const port = 2575;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check: () => boolean, timeout = 7000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (check()) return; await sleep(30); }
  throw new Error("Timed out waiting for destination state");
}
let server: ChildProcess;
before(async () => {
  server = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
    env: { ...process.env, GAME_PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout?.on("data", (data) => { output += String(data); });
  server.stderr?.on("data", (data) => { output += String(data); });
  await until(() => output.includes("Colyseus listening"), 12000);
});
after(() => { server?.kill(); });

async function withRoom(run: (host: Room<unknown, RoomView>, guest: Room<unknown, RoomView>) => Promise<void>) {
  const host = await new Client(`ws://127.0.0.1:${port}`).create<RoomView>("date", { displayName: "A" });
  let guest: Room<unknown, RoomView> | null = null;
  try {
    guest = await new Client(`ws://127.0.0.1:${port}`).joinById<RoomView>(host.roomId, { displayName: "B" });
    host.onMessage("notice", () => {}); guest.onMessage("notice", () => {});
    await until(() => host.state?.players.size === 2 && guest?.state?.players.size === 2);
    host.send("ready", true); guest.send("ready", true);
    await until(() => host.state.started && !!guest?.state.started);
    await run(host, guest);
  } finally { await guest?.leave(); await host.leave(); }
}
const sequences = new Map<string, number>();
async function move(host: Room<unknown, RoomView>, player: Room<unknown, RoomView>, x: number, z: number) {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    const p = host.state.players.get(player.sessionId)!;
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    const n = (sequences.get(player.sessionId) ?? 0) + 1;
    sequences.set(player.sessionId, n);
    const scale = d > 0.16 ? Math.min(1, d * 1.1) / d : 0;
    player.send("input", { seq: n, x: dx * scale, z: dz * scale, run: true });
    if (d <= 0.16) { await sleep(280); return; }
    await sleep(50);
  }
  throw new Error(`Cannot reach ${x}, ${z}`);
}
async function travel(host: Room<unknown, RoomView>, guest: Room<unknown, RoomView>, id: DestinationId) {
  const d = DESTINATIONS.find((item) => item.id === id)!;
  for (const p of [host, guest]) {
    await move(host, p, -3.1, 18);
    p.send("destination", { type: "travel", value: id });
    await until(() => destinationAt(DESTINATIONS, host.state.players.get(p.sessionId)!.x, host.state.players.get(p.sessionId)!.z)?.id === id);
  }
  return d.x;
}

test("park fountain is shared and garden paths respect collision", { timeout: 60000 }, async () => withRoom(async (host, guest) => {
  const x = await travel(host, guest, "park");
  const world = createCityWorld();
  assert.equal(canStand(x, -3, world.colliders), false);
  await move(host, host, x, 1.5);
  host.send("destination", { type: "fountain" });
  await until(() => !host.state.activity.fountain && !guest.state.activity.fountain);
}));

test("beach benches support synchronized seating and a return trip", { timeout: 60000 }, async () => withRoom(async (host, guest) => {
  const x = await travel(host, guest, "beach");
  assert.equal(canStand(x, -10, createCityWorld().colliders), false);
  await move(host, host, x, -5.2);
  await move(host, host, x + 4.1, -5.2);
  await move(host, guest, x + 7.5, 0);
  await move(host, guest, x + 7.5, -5.2);
  await move(host, guest, x + 6.4, -5.2);
  host.send("couple-request", "sit");
  await until(() => guest.state.pair.phase === "pending");
  guest.send("couple-answer", true);
  await until(() => host.state.pair.phase === "active");
  guest.send("couple-cancel");
  await until(() => host.state.pair.phase === "idle");
  await move(host, host, x, -5.2);
  await move(host, host, x, 11);
  host.send("destination", { type: "travel", value: "square" });
  await until(() => Math.abs(host.state.players.get(host.sessionId)!.x) < 10);
}));

test("cinema requires matching votes and synchronizes playback", { timeout: 60000 }, async () => withRoom(async (host, guest) => {
  await travel(host, guest, "cinema");
  host.send("destination", { type: "vote", value: "rail" });
  await until(() => guest.state.activity.players.get(host.sessionId)?.vote === "rail");
  assert.equal(host.state.activity.movie, "");
  guest.send("destination", { type: "vote", value: "rail" });
  await until(() => host.state.activity.movie === "rail" && guest.state.activity.movie === "rail");
  await sleep(300);
  assert.ok(Math.abs(host.state.activity.movieTime - guest.state.activity.movieTime) < 0.15);
  guest.send("destination", { type: "stop-movie" });
  await until(() => host.state.activity.movie === "");
}));

test("fair memory game and two-person wheel share authoritative state", { timeout: 90000 }, async () => withRoom(async (host, guest) => {
  const x = await travel(host, guest, "fair");
  await move(host, host, x - 10, 2.5);
  await move(host, guest, x - 7.5, 2.5);
  host.send("destination", { type: "game-start" });
  await until(() => guest.state.activity.gamePhase === "play", 7000);
  const sequence = host.state.activity.sequence;
  for (const p of [host, guest]) for (const value of sequence) p.send("destination", { type: "game-press", value });
  await until(() => host.state.activity.gamePhase === "done");
  assert.equal(guest.state.activity.players.get(host.sessionId)?.score, 1);
  assert.equal(host.state.activity.players.get(guest.sessionId)?.score, 1);
  for (const [p, side] of [[host, -1], [guest, 1]] as const) {
    await move(host, p, x + side * 2, 6);
    await move(host, p, x + side * 1.1, -0.6);
  }
  host.send("destination", { type: "board" }); guest.send("destination", { type: "board" });
  await until(() => host.state.activity.players.get(host.sessionId)?.slot === 0 && guest.state.activity.players.get(guest.sessionId)?.slot === 1);
  await until(() => guest.state.activity.wheelPhase === "riding", 7000);
  await sleep(500);
  assert.ok(host.state.players.get(host.sessionId)!.y > 1.2);
  guest.send("destination", { type: "exit-wheel" }); host.send("destination", { type: "exit-wheel" });
  await until(() => host.state.activity.wheelPhase === "idle");
}));
