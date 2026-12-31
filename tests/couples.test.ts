import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Client, type Room } from "@colyseus/sdk";
import { PAIR_SPECS, type PairKind } from "../src/lib/city/couple";
import { canStand, createCityWorld } from "../src/lib/city/world";
import type { RoomView } from "../src/lib/networking/contracts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check: () => boolean, timeout = 7000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (check()) return; await sleep(25); }
  throw new Error("Timed out waiting for couple state");
}

test("paired interactions synchronize between independent clients", { timeout: 120000 }, async () => {
  const port = 2572;
  const server = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
    env: { ...process.env, GAME_PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout.on("data", (data) => { output += String(data); });
  server.stderr.on("data", (data) => { output += String(data); });
  const rooms: Room<unknown, RoomView>[] = [];
  try {
    await until(() => output.includes("Colyseus listening"), 12000);
    const kinds = (Object.keys(PAIR_SPECS) as PairKind[]).filter((kind) => !process.env.PAIR_KIND || kind === process.env.PAIR_KIND);
    assert.ok(kinds.length);
    for (const kind of kinds) {
      const host = await new Client(`ws://127.0.0.1:${port}`).create<RoomView>("date", { displayName: "A" });
      rooms.push(host);
      const guest = await new Client(`ws://127.0.0.1:${port}`).joinById<RoomView>(host.roomId, { displayName: "B" });
      rooms.push(guest);
      host.onMessage("notice", () => {}); guest.onMessage("notice", () => {});
      await until(() => host.state?.players.size === 2 && guest.state?.players.size === 2);
      host.send("ready", true); guest.send("ready", true);
      await until(() => host.state.started && guest.state.started);
      if (kind === "sit") {
        let seq = 0;
        const goals = [{ x: 3.9, z: 6.5 }, { x: 3.9, z: 7.5 }];
        const end = Date.now() + 22000;
        for (const [i, room] of [host, guest].entries()) {
          for (;;) {
            const p = host.state.players.get(room.sessionId)!, goal = goals[i]!;
            const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz);
            const scale = d > 0.15 ? Math.min(1, d * 1.2) / d : 0;
            room.send("input", { seq: ++seq, x: dx * scale, z: dz * scale, run: false });
            if (d <= 0.15) break;
            if (Date.now() > end) throw new Error("Could not reach the bench: " + JSON.stringify([...host.state.players.values()].map((p) => [p.x, p.z])));
            await sleep(50);
          }
        }
        await sleep(300);
      }
      host.send("couple-request", kind);
      await until(() => host.state.pair.phase === "pending" && guest.state.pair.phase === "pending");
      const version = host.state.pair.version;
      host.send("couple-answer", true);
      guest.send("couple-request", kind);
      await sleep(150);
      assert.equal(host.state.pair.phase, "pending");
      guest.send("couple-answer", true);
      await until(() => host.state.pair.phase === "active" && guest.state.pair.phase === "active");
      assert.equal(guest.state.pair.version, version);
      assert.equal(guest.state.pair.from, host.sessionId);
      assert.equal(host.state.pair.kind, kind);
      const a = host.state.players.get(host.sessionId)!, b = host.state.players.get(guest.sessionId)!;
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - PAIR_SPECS[kind].spacing) < 0.08);
      await sleep(200);
      assert.ok(Math.abs(host.state.pair.elapsed - guest.state.pair.elapsed) < 0.2);
      guest.send("couple-cancel");
      await until(() => host.state.pair.phase === "release" || host.state.pair.phase === "idle");
      await until(() => host.state.pair.phase === "idle" && guest.state.pair.phase === "idle");
      if (kind === "sit") {
        const world = createCityWorld();
        for (const p of host.state.players.values()) assert.equal(canStand(p.x, p.z, world.colliders), true);
      }
      await guest.leave(); await host.leave();
      console.log(`${kind}: request, consent, alignment, shared timeline and cancellation passed`);
    }
  } finally {
    await Promise.allSettled(rooms.map((room) => room.leave()));
    server.kill();
  }
});
