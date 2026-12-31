import { canStand, groundHeight, type CityWorld } from "./world";
import type { ActorState } from "./runtime";

export const PAIR_SPECS = {
  hug: { layout: "face", spacing: 0.62, seconds: 3.2 },
  hands: { layout: "side", spacing: 0.86, seconds: 30 },
  kiss: { layout: "face", spacing: 0.64, seconds: 2.8 },
  dance: { layout: "face", spacing: 1.15, seconds: 18 },
  sit: { layout: "seat", spacing: 0.95, seconds: 60 },
  wave: { layout: "face", spacing: 1.5, seconds: 2.8 },
  flowers: { layout: "face", spacing: 1.05, seconds: 4 },
  selfie: { layout: "side", spacing: 0.88, seconds: 5 },
} as const;
export type PairKind = keyof typeof PAIR_SPECS;
export type PairPhase = "idle" | "pending" | "align" | "active" | "release";
export type PairPose = { x: number; z: number; heading: number };
export type PairView = {
  version: number; kind: PairKind | ""; phase: PairPhase; from: string; to: string; elapsed: number;
};
export const EMPTY_PAIR: PairView = { version: 0, kind: "", phase: "idle", from: "", to: "", elapsed: 0 };
export const ALIGN_SECONDS = 0.7;
export const RELEASE_SECONDS = 0.4;
export const REQUEST_SECONDS = 12;
export const PAIR_LABELS: Record<PairKind, string> = { hug: "Hug", hands: "Hold hands", kiss: "Kiss", dance: "Dance together", sit: "Sit together", wave: "Wave", flowers: "Give flowers", selfie: "Take a selfie" };
export const isPairKind = (value: unknown): value is PairKind =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(PAIR_SPECS, value);
export const pairLocked = (phase: PairPhase) => phase === "align" || phase === "active" || phase === "release";
export const angleDifference = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const ease = (t: number) => { const n = Math.max(0, Math.min(1, t)); return n * n * (3 - 2 * n); };

/** Plan both feet and facings from one shared anchor, checking the approach paths. */
export function planPair(kind: PairKind, a: PairPose, b: PairPose, world: CityWorld): [PairPose, PairPose] | null {
  const dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz);
  if (distance < 0.55 || distance > 3.2) return null;
  const spec = PAIR_SPECS[kind];
  const axis = Math.atan2(dx, dz);
  let heading = spec.layout === "side" ? axis - Math.PI / 2 : axis;
  let ux = Math.sin(axis), uz = Math.cos(axis);
  let cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
  let colliders = world.colliders;
  if (spec.layout === "seat") {
    const seat = world.seats.find((s) => {
      const front = (p: PairPose) => (p.x - s.x) * Math.sin(s.yaw) + (p.z - s.z) * Math.cos(s.yaw);
      return Math.hypot(a.x - s.x, a.z - s.z) < 3 && Math.hypot(b.x - s.x, b.z - s.z) < 3 && front(a) > 0.15 && front(b) > 0.15;
    });
    if (!seat) return null;
    heading = seat.yaw;
    ux = Math.cos(heading); uz = -Math.sin(heading);
    if (dx * ux + dz * uz < 0) { ux = -ux; uz = -uz; }
    cx = seat.x; cz = seat.z;
    colliders = world.colliders.filter((c) => Math.abs(c.x - seat.x) > 0.01 || Math.abs(c.z - seat.z) > 0.01);
  }
  const targets: [PairPose, PairPose] = [
    { x: cx - ux * spec.spacing / 2, z: cz - uz * spec.spacing / 2, heading },
    { x: cx + ux * spec.spacing / 2, z: cz + uz * spec.spacing / 2, heading: heading + (spec.layout === "face" ? Math.PI : 0) },
  ];
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const ax = a.x + (targets[0].x - a.x) * t, az = a.z + (targets[0].z - a.z) * t;
    const bx = b.x + (targets[1].x - b.x) * t, bz = b.z + (targets[1].z - b.z) * t;
    if (!canStand(ax, az, colliders) || !canStand(bx, bz, colliders) || Math.hypot(ax - bx, az - bz) < 0.6) return null;
  }
  if (spec.layout === "seat") {
    for (const target of targets) if (!canStand(target.x + Math.sin(heading) * 1.1, target.z + Math.cos(heading) * 1.1, world.colliders)) return null;
  }
  return targets;
}

export function applyPairPose(actor: ActorState, pose: PairPose) {
  actor.x = pose.x; actor.z = pose.z; actor.heading = pose.heading;
  actor.y = groundHeight(pose.x, pose.z);
  actor.action = null; actor.actionTime = 0; actor.locomotion = "Idle";
}
