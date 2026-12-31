"use client";

import { Client, type Room } from "@colyseus/sdk";
import { ROOM_CODE, type MoveInput, type PlayerWire, type RoomView } from "./contracts";
import type { Appearance } from "../characters/types";
import { EMPTY_PAIR, type PairView } from "../city/couple";
import { EMPTY_RESTAURANT, type RestaurantView } from "../city/restaurant";
import { EMPTY_ACTIVITY, type ActivityView } from "../locations/activity";
import { DEFAULT_APPEARANCES } from "../characters/types";
import { GIFT_PLAYERS, GIFT_ROOM_CODE, type GiftPlayer } from "./gift-room";
import type { ChatMessage } from "./chat";
import { EMPTY_MUSIC, type MusicView } from "./music";

type Status = "idle" | "connecting" | "connected" | "reconnecting" | "disconnected";
export type SessionView = {
  status: Status; code: string; selfId: string; name: string; started: boolean; players: PlayerWire[]; error: string; pair: PairView; restaurant: RestaurantView; activity: ActivityView;
  chat: ChatMessage[];
  music: MusicView;
};
type Frame = { at: number; players: PlayerWire[]; pair: PairView; activity: ActivityView };
const empty: SessionView = { status: "idle", code: "", selfId: "", name: "", started: false, players: [], error: "", pair: EMPTY_PAIR, restaurant: EMPTY_RESTAURANT, activity: EMPTY_ACTIVITY, chat: [], music: EMPTY_MUSIC };
let view = empty;
let room: Room<unknown, RoomView> | null = null;
let pending: Promise<void> | null = null;
let giftPending: Promise<void> | null = null;
let frames: Frame[] = [];
let revision = 0;
const listeners = new Set<() => void>();
const key = (code: string) => "everafter.live." + code;

function endpoint() {
  return process.env.NEXT_PUBLIC_GAME_SERVER_URL ||
    `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:2567`;
}
function storageGet(code: string) {
  try { return sessionStorage.getItem(key(code)); } catch { return null; }
}
function storeToken(code: string, token: string | null) {
  try { if (token) sessionStorage.setItem(key(code), token); else sessionStorage.removeItem(key(code)); } catch { /* storage may be unavailable */ }
}
function update(next: SessionView) {
  const metadata = (v: SessionView) => JSON.stringify([
    v.status, v.code, v.selfId, v.name, v.started, v.error,
    v.pair.version, v.pair.kind, v.pair.phase, v.pair.from, v.pair.to,
    v.restaurant, v.chat, v.music.trackIndex, v.music.playing, v.music.position, v.music.startedAt,
    v.activity.fountain, v.activity.movie, v.activity.wheelPhase, v.activity.gamePhase, v.activity.round, v.activity.sequence, v.activity.players,
    v.players.map((p) => [p.id, p.name, p.character, p.appearance, p.ready, p.connected]),
  ]);
  if (metadata(next) === metadata(view)) return;
  view = next;
  listeners.forEach((listener) => listener());
}
export const subscribeSession = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const sessionSnapshot = () => view;
export const serverSessionSnapshot = () => empty;
export const networkFrames = () => ({ frames, revision });
export function activityClock(): ActivityView {
  const frame = frames[frames.length - 1];
  if (!frame) return EMPTY_ACTIVITY;
  const dt = Math.min(0.05, Math.max(0, (performance.now() - frame.at) / 1000));
  const a = frame.activity;
  return { ...a, movieTime: a.movieTime + (a.movie ? dt : 0), wheelTime: a.wheelTime + (a.wheelPhase !== "idle" ? dt : 0),
    gameTime: a.gameTime + (a.gamePhase === "preview" || a.gamePhase === "play" ? dt : 0) };
}

function attach(next: Room<unknown, RoomView>) {
  room = next;
  frames = []; revision = 0;
  storeToken(next.roomId, next.reconnectionToken);
  update({ ...empty, status: "connected", code: next.roomId, selfId: next.sessionId });
  function receive(state: RoomView) {
    if (room !== next || !state?.players) return;
    const players = Array.from(state.players.values(), (p) => ({
      id: p.id, name: p.name, character: p.character, appearance: p.appearance, ready: p.ready,
      connected: p.connected, x: p.x, z: p.z, y: p.y, heading: p.heading, action: p.action,
      actionTime: p.actionTime, locomotion: p.locomotion, seated: p.seated, vx: p.vx, vz: p.vz, ack: p.ack,
    }));
    const pair: PairView = { version: state.pair.version, kind: state.pair.kind, phase: state.pair.phase, from: state.pair.from, to: state.pair.to, elapsed: state.pair.elapsed };
    const restaurant: RestaurantView = {
      inviteFrom: state.restaurant.inviteFrom, inviteTo: state.restaurant.inviteTo, inviteSeat: state.restaurant.inviteSeat,
      orders: Array.from(state.restaurant.orders.values(), (o) => ({ table: o.table, dish: o.dish, drink: o.drink, phase: o.phase, version: o.version })),
    };
    const activity: ActivityView = { fountain: state.activity.fountain, movie: state.activity.movie, movieTime: state.activity.movieTime,
      wheelPhase: state.activity.wheelPhase, wheelTime: state.activity.wheelTime, gamePhase: state.activity.gamePhase,
      gameTime: state.activity.gameTime, round: state.activity.round, sequence: state.activity.sequence,
      players: Array.from(state.activity.players.values(), (p) => ({ id: p.id, vote: p.vote, progress: p.progress, score: p.score, slot: p.slot })) };
    frames.push({ at: performance.now(), players, pair, activity });
    if (frames.length > 24) frames.shift();
    revision++;
    const chat = Array.from(state.chat.values(), (m) => ({ id: m.id, playerId: m.playerId, name: m.name, text: m.text }));
    const music: MusicView = { trackIndex: state.music.trackIndex, playing: state.music.playing, position: state.music.position, startedAt: state.music.startedAt };
    update({ status: view.status, code: next.roomId, selfId: next.sessionId, name: state.name, started: state.started, players, pair, restaurant, activity, chat, music, error: view.error });
  }
  next.onStateChange(receive);
  next.onDrop(() => {
    if (room === next) update({ ...view, status: "reconnecting", error: "Connection lost. Reconnecting…" });
  });
  next.onReconnect(() => {
    if (room !== next) return;
    storeToken(next.roomId, next.reconnectionToken);
    frames = [];
    update({ ...view, status: "connected", error: "" });
  });
  next.onError((_code, message) => {
    if (room === next) update({ ...view, error: message || "The connection encountered an error." });
  });
  next.onMessage("notice", (message: unknown) => {
    if (room !== next || typeof message !== "string") return;
    update({ ...view, error: message });
    window.setTimeout(() => { if (room === next && view.error === message) update({ ...view, error: "" }); }, 2200);
  });
  next.onLeave(() => {
    if (room !== next) return;
    room = null; storeToken(next.roomId, null); frames = [];
    update({ ...view, status: "disconnected", error: "The room connection ended. Return to the lobby to join again." });
  });
  if (next.state?.players) receive(next.state);
}

async function connect(factory: (client: Client) => Promise<Room<unknown, RoomView>>) {
  if (pending) return pending;
  pending = (async () => {
    update({ ...view, status: "connecting", error: "" });
    try {
      if (room) { const old = room; room = null; storeToken(old.roomId, null); await old.leave(); }
      const next = await factory(new Client(endpoint()));
      attach(next);
    } catch (error) {
      update({ ...empty, status: "disconnected", error: error instanceof Error ? error.message : "Could not connect to the game server." });
      throw error;
    } finally { pending = null; }
  })();
  return pending;
}
export function createLiveRoom(name: string, displayName: string, looks: Appearance) {
  return connect((client) => client.create<RoomView>("date", { name, displayName, looks }));
}
export function joinLiveRoom(code: string, displayName: string, looks: Appearance) {
  if (!ROOM_CODE.test(code)) return Promise.reject(new Error("Enter a six-character room code."));
  return connect((client) => client.joinById<RoomView>(code, { displayName, looks }));
}
export function enterGiftRoom(player: GiftPlayer) {
  const identity = GIFT_PLAYERS[player];
  if (room?.roomId === GIFT_ROOM_CODE && view.players.some((p) => p.id === view.selfId && p.name === identity.name)) return Promise.resolve();
  if (giftPending) return giftPending;
  giftPending = (async () => {
    try {
      let previous: string | null = null;
      try { previous = sessionStorage.getItem("everafter.gift.player"); } catch { /* storage unavailable */ }
      if (previous === player && storageGet(GIFT_ROOM_CODE)) {
        await restoreRoom(GIFT_ROOM_CODE);
        if (room?.roomId === GIFT_ROOM_CODE && view.status === "connected") return;
      }
      await connect((client) => client.joinById<RoomView>(GIFT_ROOM_CODE, {
        giftPlayer: player, displayName: identity.name, looks: DEFAULT_APPEARANCES[identity.character],
      }));
      try { sessionStorage.setItem("everafter.gift.player", player); } catch { /* storage unavailable */ }
    } finally { giftPending = null; }
  })();
  return giftPending;
}
export async function restoreRoom(code: string) {
  if (room?.roomId === code || pending) return pending ?? Promise.resolve();
  const token = storageGet(code);
  if (!token) {
    update({ ...empty, code, status: "disconnected", error: "Join this room from the room form to continue." });
    return;
  }
  try {
    await connect(async (client) => {
      let last: unknown;
      for (let attempt = 0; attempt < 6; attempt++) {
        try { return await client.reconnect<RoomView>(token); }
        catch (error) {
          last = error;
          if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
      throw last;
    });
  }
  catch { storeToken(code, null); }
}
export function sendRoom(type: string, payload?: unknown) {
  if (room && view.status === "connected") room.send(type, payload);
}
export function sendInput(input: MoveInput) { sendRoom("input", input); }
export async function leaveLiveRoom() {
  const old = room;
  room = null; frames = [];
  if (old) { storeToken(old.roomId, null); await old.leave(); }
  update(empty);
}
