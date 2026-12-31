import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Client, type Room } from "@colyseus/sdk";
import type { RoomView } from "../src/lib/networking/contracts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check: () => boolean, timeout = 6000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (check()) return; await sleep(30); }
  throw new Error("Timed out waiting for room state");
}

test("independent clients share authoritative state, capacity and reconnection", { timeout: 25000 }, async () => {
  const port = 2569;
  const args = process.env.TEST_BUILT_SERVER === "1" ? ["dist-server/index.mjs"] : ["--import", "tsx", "server/index.ts"];
  const server = spawn(process.execPath, args, {
    env: { ...process.env, GAME_PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout.on("data", (chunk) => { output += String(chunk); });
  server.stderr.on("data", (chunk) => { output += String(chunk); });
  const rooms: Room<unknown, RoomView>[] = [];
  try {
    await until(() => output.includes("Colyseus listening"), 10000);
    const first = new Client(`ws://127.0.0.1:${port}`);
    const second = new Client(`ws://127.0.0.1:${port}`);
    const host = await first.create<RoomView>("date", { name: "Test date", displayName: "Host" });
    rooms.push(host);
    assert.match(host.roomId, /^[A-F0-9]{6}$/);
    const guest = await second.joinById<RoomView>(host.roomId, { displayName: "Guest" });
    rooms.push(guest);
    await until(() => host.state?.players?.size === 2 && guest.state?.players?.size === 2);
    assert.notEqual(host.sessionId, guest.sessionId);
    await assert.rejects(() => new Client(`ws://127.0.0.1:${port}`).joinById(host.roomId));
    await assert.rejects(() => second.reconnect(guest.reconnectionToken));
    host.send("ready", true); guest.send("ready", true);
    await until(() => host.state.started && guest.state.started);
    const before = host.state.players.get(host.sessionId)!.x;
    for (let seq = 1; seq <= 12; seq++) {
      host.send("input", { seq, x: -1, z: 0, run: true });
      await sleep(55);
    }
    await until(() => (guest.state.players.get(host.sessionId)?.ack ?? 0) >= 12);
    assert.ok(guest.state.players.get(host.sessionId)!.x < before - 1);
    host.send("action", "Wave");
    await until(() => guest.state.players.get(host.sessionId)?.action === "Wave");
    const token = guest.reconnectionToken;
    guest.reconnection.enabled = false;
    await guest.leave(false);
    await until(() => host.state.players.get(guest.sessionId)?.connected === false);
    const resumed = await second.reconnect<RoomView>(token);
    rooms.push(resumed);
    assert.equal(resumed.sessionId, guest.sessionId);
    await until(() => host.state.players.get(resumed.sessionId)?.connected === true);
    await resumed.leave();
    await host.leave();
    await sleep(250);
    await assert.rejects(() => first.joinById(host.roomId));
  } finally {
    await Promise.allSettled(rooms.map((room) => room.leave()));
    server.kill();
  }
});
