import { schema, t, type SchemaType } from "@colyseus/schema";
import type { CharacterId, CharacterAction, Locomotion } from "../src/lib/characters/types";
import type { PairKind, PairPhase } from "../src/lib/city/couple";
import type { ActivityView } from "../src/lib/locations/activity";

export const PairState = schema({
  version: t.uint32().default(0),
  kind: t.string<PairKind | "">().default(""),
  phase: t.string<PairPhase>().default("idle"),
  from: t.string().default(""),
  to: t.string().default(""),
  elapsed: t.float32().default(0),
}, "PairState");

export const PlayerState = schema({
  id: t.string().default(""),
  name: t.string().default(""),
  character: t.string<CharacterId>().default("adrian"),
  appearance: t.string().default(""),
  ready: t.boolean().default(false),
  connected: t.boolean().default(true),
  x: t.float32().default(0),
  z: t.float32().default(0),
  y: t.float32().default(0),
  heading: t.float32().default(Math.PI),
  action: t.string<CharacterAction | "">().default(""),
  actionTime: t.float32().default(0),
  locomotion: t.string<Locomotion>().default("Idle"),
  seated: t.string().default(""),
  vx: t.float32().default(0),
  vz: t.float32().default(0),
  ack: t.uint32().default(0),
}, "PlayerState");
export type PlayerState = SchemaType<typeof PlayerState>;

export const MealState = schema({
  table: t.string().default(""),
  dish: t.string().default(""),
  drink: t.string().default(""),
  phase: t.string().default(""),
  version: t.uint32().default(0),
}, "MealState");
export const RestaurantState = schema({
  inviteFrom: t.string().default(""),
  inviteTo: t.string().default(""),
  inviteSeat: t.string().default(""),
  orders: t.map(MealState),
}, "RestaurantState");

export const ActivityPlayerState = schema({
  id: t.string().default(""), vote: t.string().default(""), progress: t.uint8().default(0),
  score: t.uint32().default(0), slot: t.int8().default(-1),
}, "ActivityPlayerState");
export const ActivityState = schema({
  fountain: t.boolean().default(true), movie: t.string().default(""), movieTime: t.float32().default(0),
  wheelPhase: t.string<ActivityView["wheelPhase"]>().default("idle"), wheelTime: t.float32().default(0),
  gamePhase: t.string<ActivityView["gamePhase"]>().default("idle"), gameTime: t.float32().default(0),
  round: t.uint32().default(0), sequence: t.string().default(""), players: t.map(ActivityPlayerState),
}, "ActivityState");

export const ChatState = schema({
  id: t.uint32().default(0), playerId: t.string().default(""),
  name: t.string().default(""), text: t.string().default(""),
}, "ChatState");
export const MusicState = schema({
  trackIndex: t.uint8().default(0), playing: t.boolean().default(false),
  position: t.float64().default(0), startedAt: t.float64().default(0),
}, "MusicState");

export const DateState = schema({
  name: t.string().default(""),
  started: t.boolean().default(false),
  players: t.map(PlayerState),
  pair: PairState,
  restaurant: RestaurantState,
  activity: ActivityState,
  chat: t.map(ChatState),
  music: MusicState,
}, "DateState");
export type DateState = SchemaType<typeof DateState>;
