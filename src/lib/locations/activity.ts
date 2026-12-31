import { DESTINATIONS } from "./index";
import type { DestinationId } from "./types";
import type { ActorState } from "../city/runtime";

export const MOVIES = [
  { id: "lagoon", name: "The Glass Lagoon", description: "A voyage across a painted sea" },
  { id: "rail", name: "The Night Express", description: "A train through the mountains" },
  { id: "garden", name: "A Garden at Dusk", description: "A floral study in evening light" },
] as const;
export const COLORS = ["Amber", "Rose", "Sage", "Azure"] as const;
export const GAME_COLORS = ["#d7a55a", "#b96f70", "#729474", "#668da5"];
export const WHEEL = { x: 0, z: -4.5, centerY: 6.2, radius: 5, stationZ: -2.1, boarding: 4, duration: 20 };
export const GAME_PREVIEW = 3;
export const MOVIE_SECONDS = 40;
export type ActivityPlayer = { id: string; vote: string; progress: number; score: number; slot: number };
export type ActivityView = {
  fountain: boolean; movie: string; movieTime: number; wheelPhase: "idle" | "boarding" | "riding"; wheelTime: number;
  gamePhase: "idle" | "preview" | "play" | "done"; gameTime: number; round: number; sequence: string; players: ActivityPlayer[];
};
export const EMPTY_ACTIVITY: ActivityView = {
  fountain: true, movie: "", movieTime: 0, wheelPhase: "idle", wheelTime: 0,
  gamePhase: "idle", gameTime: 0, round: 0, sequence: "", players: [],
};
export function activityPlayer(view: ActivityView, id: string) { return view.players.find((p) => p.id === id); }
export function wheelPose(slot: number, phase: ActivityView["wheelPhase"], time: number): ActorState & { heading: number } {
  const d = DESTINATIONS.find((item) => item.id === "fair")!;
  const angle = phase === "riding" ? Math.PI * 2 * Math.min(1, time / WHEEL.duration) : 0;
  return {
    x: d.x + Math.sin(angle) * WHEEL.radius + (slot === 0 ? -0.48 : 0.48),
    z: d.z + WHEEL.z, y: WHEEL.centerY - Math.cos(angle) * WHEEL.radius,
    heading: 0, action: "Sit", actionTime: 0, locomotion: "Idle", seated: null,
  };
}
export function nearFeature(actor: Pick<ActorState, "x" | "z">, id: DestinationId, x: number, z: number, radius: number) {
  const d = DESTINATIONS.find((item) => item.id === id)!;
  return Math.hypot(actor.x - d.x - x, actor.z - d.z - z) <= radius;
}
