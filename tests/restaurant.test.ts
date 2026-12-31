import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Client, type Room } from "@colyseus/sdk";
import { canStand, createCityWorld } from "../src/lib/city/world";
import { nearbyTable, TABLES } from "../src/lib/city/restaurant";
import type { RoomView } from "../src/lib/networking/contracts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check: () => boolean, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (check()) return; await sleep(25); }
  throw new Error("Timed out waiting for restaurant state");
}

test("café doorway and furniture collision match the dining layout", () => {
  const world = createCityWorld();
  assert.ok(canStand(0, -28, world.colliders));
  assert.ok(canStand(0, -30, world.colliders));
  assert.equal(nearbyTable(-1.2, -30.5)?.id, "table-2");
  assert.equal(canStand(4, -28, world.colliders), false);
  for (const table of TABLES) {
    assert.equal(canStand(table.x, table.z, world.colliders), false);
    for (const seat of table.seats) {
      assert.equal(canStand(seat.x, seat.z, world.colliders), false);
      assert.ok(canStand(seat.exitX, seat.exitZ, world.colliders));
    }
  }
});

test("two clients seat, invite, order, eat and stand in the café", { timeout: 120000 }, async () => {
  const port = 2573;
  const server = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
    env: { ...process.env, GAME_PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout.on("data", (data) => { output += String(data); });
  server.stderr.on("data", (data) => { output += String(data); });
  const rooms: Room<unknown, RoomView>[] = [];
  try {
    await until(() => output.includes("Colyseus listening"), 12000);
    const host = await new Client(`ws://127.0.0.1:${port}`).create<RoomView>("date", { displayName: "A" });
    rooms.push(host);
    const guest = await new Client(`ws://127.0.0.1:${port}`).joinById<RoomView>(host.roomId, { displayName: "B" });
    rooms.push(guest);
    host.onMessage("notice", () => {}); guest.onMessage("notice", () => {});
    await until(() => host.state?.players.size === 2);
    host.send("ready", true); guest.send("ready", true);
    await until(() => host.state.started && guest.state.started);
    const seq = new Map<string, number>();
    async function move(room: Room<unknown, RoomView>, x: number, z: number) {
      const deadline = Date.now() + 18000;
      for (;;) {
        const p = host.state.players.get(room.sessionId)!;
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
        const scale = d > 0.16 ? Math.min(1, d * 1.2) / d : 0;
        const n = (seq.get(room.sessionId) ?? 0) + 1;
        seq.set(room.sessionId, n);
        room.send("input", { seq: n, x: dx * scale, z: dz * scale, run: false });
        if (d <= 0.16) { await sleep(300); return; }
        if (Date.now() > deadline) throw new Error(`Cannot reach ${x},${z} from ${p.x},${p.z}`);
        await sleep(50);
      }
    }
    for (const [room, side] of [[host, -1], [guest, 1]] as const) {
      for (const [x, z] of [[side * 3.2, 18], [side * 3.2, -25], [side * 0.75, -29.4], [side * 1.2, -30.5]]) await move(room, x!, z!);
    }
    host.send("restaurant", { type: "sit", seat: "table-2-left" });
    await until(() => host.state.players.get(host.sessionId)?.seated === "table-2-left");
    host.send("restaurant", { type: "invite", seat: "table-2-right" });
    await until(() => guest.state.restaurant.inviteTo === guest.sessionId);
    host.send("restaurant", { type: "answer", accept: true });
    await sleep(150);
    assert.equal(host.state.restaurant.inviteTo, guest.sessionId);
    guest.send("restaurant", { type: "answer", accept: true });
    await until(() => host.state.players.get(guest.sessionId)?.seated === "table-2-right");
    host.send("restaurant", { type: "order", dish: "risotto", drink: "lemonade" });
    await until(() => guest.state.restaurant.orders.get("table-2")?.phase === "served");
    assert.equal(guest.state.restaurant.orders.get("table-2")?.dish, "risotto");
    guest.send("restaurant", { type: "eat" });
    await until(() => host.state.players.get(guest.sessionId)?.action === "Eat");
    guest.send("restaurant", { type: "stand" });
    await until(() => host.state.players.get(guest.sessionId)?.seated === "");
    host.send("restaurant", { type: "clear" });
    await until(() => !guest.state.restaurant.orders.has("table-2"));
    host.send("restaurant", { type: "stand" });
    await until(() => guest.state.players.get(host.sessionId)?.seated === "");
  } finally {
    await Promise.allSettled(rooms.map((room) => room.leave()));
    server.kill();
  }
});
