import type { Appearance, CharacterAction, CharacterId, Locomotion } from "../characters/types";
import type { ActorState } from "../city/runtime";
import type { PairView } from "../city/couple";
import type { ActivityView, ActivityPlayer } from "../locations/activity";
import type { ChatMessage } from "./chat";
import type { MusicView } from "./music";

export const TICK_SECONDS = 0.05;
export const ROOM_CODE = /^[A-F0-9]{6}$/;
export const ACTIONS = ["Wave", "Sit", "Dance", "TurnLeft", "TurnRight"] as const;
export type ClientAction = typeof ACTIONS[number];
export type MoveInput = { seq: number; x: number; z: number; run: boolean };

export type PlayerView = ActorState & {
  id: string;
  name: string;
  character: CharacterId;
  appearance: string;
  ready: boolean;
  connected: boolean;
  vx: number;
  vz: number;
  ack: number;
};

export type RoomView = {
  chat: Map<string, ChatMessage>;
  music: MusicView;
  name: string;
  started: boolean;
  players: Map<string, PlayerWire>;
  pair: PairView;
  restaurant: {
    inviteFrom: string; inviteTo: string; inviteSeat: string;
    orders: Map<string, { table: string; dish: string; drink: string; phase: string; version: number }>;
  };
  activity: Omit<ActivityView, "players"> & { players: Map<string, ActivityPlayer> };
};

export type PlayerWire = Omit<PlayerView, "action" | "seated"> & { action: string; seated: string };

export type { Appearance, CharacterAction, CharacterId, Locomotion };
