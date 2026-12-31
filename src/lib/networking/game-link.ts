"use client";

import { movementInput } from "../city/input";
import { stepRuntime, type ActorState, type CityRuntime } from "../city/runtime";
import type { CityWorld } from "../city/world";
import type { CharacterAction, Locomotion } from "../characters/types";
import { TICK_SECONDS, type MoveInput, type PlayerWire } from "./contracts";
import { pairLocked } from "../city/couple";
import { networkFrames, sendInput, sessionSnapshot } from "./session";

let identity = "";
let revision = -1;
let sequence = 0;
let accumulator = 0;
let pending: MoveInput[] = [];

function applyActor(actor: ActorState, p: PlayerWire) {
  actor.x = p.x; actor.z = p.z; actor.y = p.y; actor.heading = p.heading;
  actor.action = (p.action || null) as CharacterAction | null;
  actor.actionTime = p.actionTime; actor.locomotion = p.locomotion as Locomotion;
  actor.seated = p.seated || null;
}
function angle(a: number, b: number, t: number) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
}

function smoothLocalPose(runtime: CityRuntime, dt: number) {
  const pose = runtime.renderPose;
  if (!pose || Math.hypot(pose.x - runtime.x, pose.z - runtime.z) > 2) {
    runtime.renderPose = { x: runtime.x, z: runtime.z, y: runtime.y, heading: runtime.heading };
    return;
  }
  const t = 1 - Math.exp(-dt * 24);
  pose.x += (runtime.x - pose.x) * t;
  pose.z += (runtime.z - pose.z) * t;
  pose.y += (runtime.y - pose.y) * t;
  pose.heading = angle(pose.heading, runtime.heading, t);
}

/** Fixed-step local prediction and delayed remote snapshot interpolation. */
export function advanceOnline(runtime: CityRuntime, world: CityWorld, dt: number) {
  const session = sessionSnapshot();
  const { frames, revision: current } = networkFrames();
  if (identity !== session.selfId) {
    identity = session.selfId; revision = -1; sequence = 0; accumulator = 0; pending = [];
  }
  const latest = frames[frames.length - 1];
  const self = latest?.players.find((p) => p.id === session.selfId);
  const remote = latest?.players.find((p) => p.id !== session.selfId);
  const pair = latest?.pair;
  const initiator = latest?.players.find((p) => p.id === pair?.from);
  runtime.pair = pair?.kind && initiator ? {
    version: pair.version, kind: pair.kind, phase: pair.phase, initiator: initiator.character,
    elapsed: pair.elapsed + Math.min(0.05, Math.max(0, (performance.now() - (latest?.at ?? 0)) / 1000)),
  } : null;
  const locked = !!pair && pairLocked(pair.phase) || (latest?.activity.players.find((p) => p.id === session.selfId)?.slot ?? -1) >= 0;
  runtime.partnerPresent = !!remote;
  if (remote) {
    const renderAt = performance.now() - 100;
    let before = frames[0], after = latest;
    for (let i = frames.length - 1; i >= 0; i--) {
      if (frames[i]!.at <= renderAt) { before = frames[i]; after = frames[i + 1] ?? frames[i]; break; }
    }
    const a = before?.players.find((p) => p.id === remote.id) ?? remote;
    const b = after?.players.find((p) => p.id === remote.id) ?? remote;
    const t = before && after && after.at > before.at ? Math.max(0, Math.min(1, (renderAt - before.at) / (after.at - before.at))) : 1;
    applyActor(runtime.partner, t < 0.5 ? a : b);
    runtime.partner.x = a.x + (b.x - a.x) * t;
    runtime.partner.z = a.z + (b.z - a.z) * t;
    runtime.partner.y = a.y + (b.y - a.y) * t;
    runtime.partner.heading = angle(a.heading, b.heading, t);
  } else {
    runtime.partner.x = 1000; runtime.partner.z = 1000;
  }
  if (!self) return;
  if (current !== revision) {
    revision = current;
    pending = pending.filter((input) => input.seq > self.ack);
    sequence = Math.max(sequence, self.ack);
    applyActor(runtime, self);
    runtime.velocity.x = self.vx; runtime.velocity.z = self.vz;
    if (locked) pending = [];
    else for (const input of pending) stepRuntime(runtime, world, TICK_SECONDS, input);
  }
  if (session.status !== "connected" || !session.started) {
    pending = []; accumulator = 0;
    smoothLocalPose(runtime, dt);
    return;
  }
  accumulator += Math.min(dt, 0.05);
  while (accumulator >= TICK_SECONDS) {
    accumulator -= TICK_SECONDS;
    const { forward, right } = movementInput(runtime.keys, runtime.joystick);
    const input: MoveInput = {
      seq: ++sequence,
      x: locked ? 0 : -Math.sin(runtime.yaw) * forward + Math.cos(runtime.yaw) * right,
      z: locked ? 0 : -Math.cos(runtime.yaw) * forward - Math.sin(runtime.yaw) * right,
      run: runtime.sprint || runtime.keys.has("ShiftLeft") || runtime.keys.has("ShiftRight"),
    };
    pending.push(input);
    if (pending.length > 40) pending.shift();
    sendInput(input);
    if (!locked) stepRuntime(runtime, world, TICK_SECONDS, input);
  }
  smoothLocalPose(runtime, dt);
}
