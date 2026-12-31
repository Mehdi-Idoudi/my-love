import { canStand, groundHeight, SPAWN, type CityWorld } from "./world";
import type { CharacterAction, CharacterId, Locomotion } from "../characters/types";
import { movementInput } from "./input";
import type { PairKind, PairPhase } from "./couple";
import { restaurantSeat } from "./restaurant";

export type ActorState = {
  x: number;
  z: number;
  y: number;
  heading: number;
  action: CharacterAction | null;
  actionTime: number;
  locomotion: Locomotion;
  seated: string | null;
};

type HugTransition = {
  time: number;
  fromX: number;
  fromZ: number;
  fromHeading: number;
  activeHeading: number;
  targetX: number;
  targetZ: number;
};

export type CityRuntime = ActorState & {
  active: CharacterId;
  partner: ActorState;
  hug: HugTransition | null;
  yaw: number;
  pitch: number;
  distance: number;
  sprint: boolean;
  keys: Set<string>;
  joystick: { x: number; y: number };
  velocity: { x: number; z: number };
  sensitivity: number;
  partnerPresent: boolean;
  renderPose: { x: number; z: number; y: number; heading: number } | null;
  pair: { version: number; kind: PairKind; phase: PairPhase; elapsed: number; initiator: CharacterId } | null;
};

const durations: Partial<Record<CharacterAction, number>> = { Wave: 2.4, TurnLeft: 0.85, TurnRight: 0.85 };
const angleDelta = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function actor(x: number, z: number): ActorState {
  return { x, z, y: 0, heading: Math.PI, action: null, actionTime: 0, locomotion: "Idle", seated: null };
}

export function createRuntime(): CityRuntime {
  return {
    ...actor(SPAWN.x, SPAWN.z), active: "adrian", partner: actor(2.2, SPAWN.z), hug: null,
    yaw: 0, pitch: 0.27, distance: 6.8, sprint: false, keys: new Set(), joystick: { x: 0, y: 0 },
    velocity: { x: 0, z: 0 }, sensitivity: 1,
    partnerPresent: true,
    renderPose: null,
    pair: null,
  };
}

export function createOnlineRuntime(id: CharacterId): CityRuntime {
  const runtime = createRuntime();
  switchCharacter(runtime, id);
  runtime.partnerPresent = false;
  runtime.partner.x = runtime.partner.z = 1000;
  return runtime;
}

export function characterState(runtime: CityRuntime, id: CharacterId): ActorState {
  return runtime.active === id ? runtime : runtime.partner;
}

export function cancelHug(runtime: CityRuntime) {
  if (!runtime.hug) return;
  runtime.hug = null;
  if (runtime.action === "Hug") runtime.action = null;
  if (runtime.partner.action === "Hug") runtime.partner.action = null;
}

export function switchCharacter(runtime: CityRuntime, id: CharacterId) {
  if (runtime.active === id) return;
  cancelHug(runtime);
  const previous: ActorState = {
    x: runtime.x, z: runtime.z, y: runtime.y, heading: runtime.heading,
    action: runtime.action, actionTime: runtime.actionTime, locomotion: "Idle", seated: runtime.seated,
  };
  Object.assign(runtime, runtime.partner);
  runtime.partner = previous;
  runtime.active = id;
  runtime.locomotion = "Idle";
  runtime.sprint = false;
  runtime.velocity.x = runtime.velocity.z = 0;
  runtime.keys.clear();
  setJoystick(runtime, 0, 0);
  recenterCamera(runtime);
}

export function resetRuntime(runtime: CityRuntime) {
  const selected = runtime.active;
  const sensitivity = runtime.sensitivity;
  Object.assign(runtime, createRuntime());
  switchCharacter(runtime, selected);
  runtime.sensitivity = sensitivity;
}

export function setJoystick(runtime: CityRuntime, x: number, y: number) {
  runtime.joystick.x = x;
  runtime.joystick.y = y;
}

export function setSprint(runtime: CityRuntime, sprint: boolean) {
  runtime.sprint = sprint;
}

export function setCameraSensitivity(runtime: CityRuntime, value: number) {
  runtime.sensitivity = Math.max(0.5, Math.min(2, value));
}

export function recenterCamera(runtime: CityRuntime) {
  runtime.yaw = runtime.heading + Math.PI;
  runtime.pitch = 0.27;
  runtime.distance = 6.8;
}

export function playAction(runtime: CityRuntime, action: Exclude<CharacterAction, "Hug"> | null) {
  cancelHug(runtime);
  if (runtime.seated) return;
  runtime.action = action;
  runtime.actionTime = 0;
  runtime.locomotion = "Idle";
  runtime.velocity.x = runtime.velocity.z = 0;
}

export type Interaction = { kind: "stand" | "sit" | "hug"; id: string; label: string };

export function nearbyInteraction(runtime: CityRuntime, world: CityWorld): Interaction | null {
  if (runtime.hug) return null;
  if (runtime.seated) return { kind: "stand", id: runtime.seated, label: "Stand up" };
  const partnerDistance = Math.hypot(runtime.x - runtime.partner.x, runtime.z - runtime.partner.z);
  let distance = partnerDistance >= 0.45 && partnerDistance <= 3.2 && !runtime.partner.seated ? partnerDistance : Infinity;
  let result: Interaction | null = Number.isFinite(distance) ? { kind: "hug", id: "partner", label: "Hug partner" } : null;
  for (const seat of world.seats) {
    const dx = runtime.x - seat.x, dz = runtime.z - seat.z;
    const front = dx * Math.sin(seat.yaw) + dz * Math.cos(seat.yaw);
    const d = Math.hypot(dx, dz);
    if (front > 0.15 && d < 2 && d < distance) {
      distance = d;
      result = { kind: "sit", id: seat.id, label: "Sit on bench" };
    }
  }
  return result;
}

export function standUp(runtime: CityRuntime, world: CityWorld): boolean {
  const diningSeat = restaurantSeat(runtime.seated);
  if (diningSeat) {
    for (const offset of [0, 0.6, -0.6]) {
      const x = diningSeat.exitX + offset, z = diningSeat.exitZ;
      if (!canStand(x, z, world.colliders) || Math.hypot(x - runtime.partner.x, z - runtime.partner.z) < 0.6) continue;
      runtime.x = x; runtime.z = z; runtime.seated = null; runtime.action = null; runtime.actionTime = 0;
      return true;
    }
    return false;
  }
  const seat = world.seats.find((item) => item.id === runtime.seated);
  if (!seat) return false;
  for (const offset of [0, 0.6, -0.6]) {
    const x = seat.x + Math.sin(seat.yaw) * 1.05 + Math.cos(seat.yaw) * offset;
    const z = seat.z + Math.cos(seat.yaw) * 1.05 - Math.sin(seat.yaw) * offset;
    if (!canStand(x, z, world.colliders) || Math.hypot(x - runtime.partner.x, z - runtime.partner.z) < 0.6) continue;
    runtime.x = x; runtime.z = z; runtime.seated = null; runtime.action = null; runtime.actionTime = 0;
    return true;
  }
  return false;
}

export function interact(runtime: CityRuntime, world: CityWorld): string {
  const candidate = nearbyInteraction(runtime, world);
  if (!candidate) return "Nothing nearby to interact with.";
  if (candidate.kind === "hug") return beginHug(runtime, world) || "Preparing a hug.";
  if (candidate.kind === "stand") return standUp(runtime, world) ? "Standing up." : "There is no room to stand here.";
  const seat = world.seats.find((item) => item.id === candidate.id);
  if (!seat) return "Bench unavailable.";
  cancelHug(runtime);
  runtime.x = seat.x; runtime.z = seat.z; runtime.heading = seat.yaw;
  runtime.seated = seat.id; runtime.action = "Sit"; runtime.actionTime = 0;
  runtime.velocity.x = runtime.velocity.z = 0;
  return "Sitting down.";
}

/** Align both local actors for a short, synchronized embrace. */
export function beginHug(runtime: CityRuntime, world: CityWorld): string | null {
  if (runtime.seated || runtime.partner.seated) return "Stand up before hugging.";
  const dx = runtime.partner.x - runtime.x, dz = runtime.partner.z - runtime.z;
  const distance = Math.hypot(dx, dz);
  if (distance > 3.2 || distance < 0.45) return "Move within a few steps of the other character first.";
  const heading = Math.atan2(dx, dz);
  const targetX = runtime.x + Math.sin(heading) * 0.58;
  const targetZ = runtime.z + Math.cos(heading) * 0.58;
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    if (!canStand(runtime.partner.x + (targetX - runtime.partner.x) * t,
      runtime.partner.z + (targetZ - runtime.partner.z) * t, world.colliders)) {
      return "There is not enough space for a hug here.";
    }
  }
  runtime.action = runtime.partner.action = null;
  runtime.velocity.x = runtime.velocity.z = 0;
  runtime.actionTime = runtime.partner.actionTime = 0;
  runtime.hug = {
    time: 0, fromX: runtime.partner.x, fromZ: runtime.partner.z, fromHeading: runtime.partner.heading,
    activeHeading: heading, targetX, targetZ,
  };
  return null;
}

function advanceAction(actor: ActorState, dt: number) {
  const action = actor.action;
  if (!action) return;
  const duration = durations[action];
  const elapsed = actor.actionTime;
  actor.actionTime += dt;
  if (action === "TurnLeft" || action === "TurnRight") {
    const step = Math.min(dt, Math.max(0, 0.85 - elapsed));
    actor.heading += (action === "TurnLeft" ? 1 : -1) * (Math.PI / 2) * step / 0.85;
  }
  if (duration && actor.actionTime >= duration) {
    actor.action = null;
    actor.actionTime = 0;
  }
  if (action === "Eat" && actor.actionTime >= 4.8) {
    actor.action = actor.seated ? "Sit" : null;
    actor.actionTime = 0;
  }
}

/** Local simulation owns mutable state outside the React render cycle. */
export function stepRuntime(runtime: CityRuntime, world: CityWorld, dt: number, worldInput?: { x: number; z: number; run: boolean }) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 0.05);
  const { forward, right } = worldInput
    ? { forward: -worldInput.z, right: worldInput.x }
    : movementInput(runtime.keys, runtime.joystick);
  const magnitude = Math.hypot(forward, right);
  if (runtime.seated && magnitude > 0.05) standUp(runtime, world);
  if (!runtime.seated && magnitude > 0.05) {
    cancelHug(runtime);
    runtime.action = null;
    runtime.actionTime = 0;
  }
  const running = worldInput ? worldInput.run : runtime.sprint || runtime.keys.has("ShiftLeft") || runtime.keys.has("ShiftRight");
  const speed = running ? 6.5 : 3.6;
  const targetX = runtime.seated ? 0 : (worldInput ? right : -Math.sin(runtime.yaw) * forward + Math.cos(runtime.yaw) * right) * speed;
  const targetZ = runtime.seated ? 0 : (worldInput ? -forward : -Math.cos(runtime.yaw) * forward - Math.sin(runtime.yaw) * right) * speed;
  const vx = targetX - runtime.velocity.x, vz = targetZ - runtime.velocity.z;
  const change = Math.hypot(vx, vz);
  const limit = (magnitude > 0.05 ? 16 : 20) * dt;
  if (change <= limit) { runtime.velocity.x = targetX; runtime.velocity.z = targetZ; }
  else { runtime.velocity.x += vx / change * limit; runtime.velocity.z += vz / change * limit; }
  const dx = runtime.velocity.x * dt, dz = runtime.velocity.z * dt;
  if (!runtime.seated && Math.hypot(dx, dz) > 0.00001) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
    const oldX = runtime.x, oldZ = runtime.z;
    for (let i = 0; i < steps; i++) {
      if (canStand(runtime.x + dx / steps, runtime.z, world.colliders) &&
        Math.hypot(runtime.x + dx / steps - runtime.partner.x, runtime.z - runtime.partner.z) > 0.55) runtime.x += dx / steps;
      else runtime.velocity.x = 0;
      if (canStand(runtime.x, runtime.z + dz / steps, world.colliders) &&
        Math.hypot(runtime.x - runtime.partner.x, runtime.z + dz / steps - runtime.partner.z) > 0.55) runtime.z += dz / steps;
      else runtime.velocity.z = 0;
    }
    const moved = Math.hypot(runtime.x - oldX, runtime.z - oldZ);
    runtime.locomotion = moved > 0.0001 ? Math.hypot(runtime.velocity.x, runtime.velocity.z) > 4.3 ? "Run" : "Walk" : "Idle";
    if (moved > 0.0001) {
      const desired = Math.atan2(runtime.x - oldX, runtime.z - oldZ);
      runtime.heading += angleDelta(runtime.heading, desired) * (1 - Math.exp(-dt * 12));
    }
  } else {
    runtime.locomotion = "Idle";
  }
  runtime.partner.locomotion = "Idle";
  if (runtime.hug) {
    const hug = runtime.hug;
    hug.time += dt;
    const t = Math.min(1, hug.time / 0.5);
    const eased = t * t * (3 - 2 * t);
    runtime.partner.x = hug.fromX + (hug.targetX - hug.fromX) * eased;
    runtime.partner.z = hug.fromZ + (hug.targetZ - hug.fromZ) * eased;
    runtime.heading += angleDelta(runtime.heading, hug.activeHeading) * eased;
    runtime.partner.heading = hug.fromHeading + angleDelta(hug.fromHeading, hug.activeHeading + Math.PI) * eased;
    if (hug.time >= 0.5) {
      runtime.action = runtime.partner.action = "Hug";
      runtime.actionTime = runtime.partner.actionTime = hug.time - 0.5;
    }
    if (hug.time >= 3.1) cancelHug(runtime);
  } else {
    advanceAction(runtime, dt);
    advanceAction(runtime.partner, dt);
  }
  const smoothing = 1 - Math.exp(-dt * 15);
  runtime.y += (groundHeight(runtime.x, runtime.z) - runtime.y) * smoothing;
  runtime.partner.y += (groundHeight(runtime.partner.x, runtime.partner.z) - runtime.partner.y) * smoothing;
}
