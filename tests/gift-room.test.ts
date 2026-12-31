import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Client, type Room } from "@colyseus/sdk";
import { GIFT_ROOM_CODE } from "../src/lib/networking/gift-room";
import type { RoomView } from "../src/lib/networking/contracts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check: () => boolean, timeout = 7000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (check()) return; await sleep(30); }
  throw new Error("Timed out waiting for the shared date room");
}
test("Ioana and Mehdi enter the same room directly with fixed characters", { timeout: 30000 }, async () => {
  const port = 2576;
  const server = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
    env: { ...process.env, GAME_PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout.on("data", (data) => { output += String(data); });
  server.stderr.on("data", (data) => { output += String(data); });
  const rooms: Room<unknown, RoomView>[] = [];
  const join = (giftPlayer: "ioana" | "mehdi") =>
    new Client(`ws://127.0.0.1:${port}`).joinById<RoomView>(GIFT_ROOM_CODE, { giftPlayer });
  try {
    await until(() => output.includes("Colyseus listening"), 12000);
    const mehdi = await join("mehdi"); rooms.push(mehdi);
    await until(() => mehdi.state?.players?.size === 1);
    assert.equal(mehdi.state.started, true);
    assert.equal(mehdi.state.players.get(mehdi.sessionId)?.name, "Mehdi");
    assert.equal(mehdi.state.players.get(mehdi.sessionId)?.character, "adrian");
    await assert.rejects(join("mehdi"));
    const ioana = await join("ioana"); rooms.push(ioana);
    await until(() => mehdi.state?.players?.size === 2 && ioana.state?.players?.size === 2);
    assert.equal(ioana.roomId, mehdi.roomId);
    assert.equal(ioana.state.players.get(ioana.sessionId)?.name, "Ioana");
    assert.equal(ioana.state.players.get(ioana.sessionId)?.character, "mira");
    assert.equal(ioana.state.started, true);
    mehdi.send("music", { action: "toggle", expectedIndex: 0 });
    await until(() => mehdi.state.music.playing && ioana.state.music.playing);
    mehdi.send("music", { action: "next", expectedIndex: 0 });
    await until(() => mehdi.state.music.trackIndex === 1 && ioana.state.music.trackIndex === 1);
    ioana.send("music", { action: "previous", expectedIndex: 1 });
    await until(() => mehdi.state.music.trackIndex === 0 && ioana.state.music.trackIndex === 0);
    mehdi.send("chat", "  Hello, Ioana!  ");
    await until(() => ioana.state.chat.size === 1);
    assert.equal([...ioana.state.chat.values()][0]?.text, "Hello, Ioana!");
    assert.equal([...ioana.state.chat.values()][0]?.playerId, mehdi.sessionId);
    ioana.send("chat", "Hello, Mehdi!");
    await until(() => mehdi.state.chat.size === 2);
    assert.equal([...mehdi.state.chat.values()][1]?.name, "Ioana");
    await ioana.leave();
    await until(() => mehdi.state.players.size === 1);
    assert.equal(mehdi.state.started, true);
    await mehdi.leave();
    const returning = await join("ioana"); rooms.push(returning);
    await until(() => returning.state?.players?.size === 1);
    assert.equal(returning.state.started, false);
  } finally {
    await Promise.allSettled(rooms.map((room) => room.leave()));
    server.kill();
  }
});
