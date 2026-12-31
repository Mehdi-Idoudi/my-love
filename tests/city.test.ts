import { test } from "node:test";
import assert from "node:assert/strict";
import { canStand, createCityWorld, groundHeight, SPAWN } from "../src/lib/city/world";
import { beginHug, characterState, createRuntime, interact, nearbyInteraction, playAction, resetRuntime, setJoystick, setSprint, stepRuntime, switchCharacter } from "../src/lib/city/runtime";
import { joystickPosition, movementInput } from "../src/lib/city/input";
import { cameraClearance, orbitCamera, zoomCamera } from "../src/lib/city/camera";

const world = createCityWorld();

test("the town is deterministic and has a walkable spawn", () => {
  assert.deepEqual(createCityWorld(), world);
  assert.equal(canStand(SPAWN.x, SPAWN.z, world.colliders), true);
  assert.ok(world.signs.length >= 10);
  assert.ok(Object.values(world.batches).every((batch) => batch.length > 0));
});

test("buildings, fountain and world boundaries block movement", () => {
  assert.equal(canStand(26.5, -5, world.colliders), false);
  assert.equal(canStand(0, -2, world.colliders), false);
  assert.equal(canStand(31, 0, world.colliders), false);
  assert.equal(canStand(0, 10, world.colliders), true);
});

test("walking stops at the fountain without tunneling", () => {
  const runtime = createRuntime();
  runtime.keys.add("KeyW");
  for (let i = 0; i < 200; i++) stepRuntime(runtime, world, 0.05);
  assert.ok(runtime.z >= 1 && runtime.z < 1.4);
  assert.equal(canStand(runtime.x, runtime.z, world.colliders), true);
});

test("touch input and reset work", () => {
  const runtime = createRuntime();
  setJoystick(runtime, 1, 0);
  stepRuntime(runtime, world, 0.05);
  assert.ok(runtime.x > 0);
  resetRuntime(runtime);
  assert.equal(runtime.x, SPAWN.x);
  assert.equal(runtime.z, SPAWN.z);
  assert.deepEqual(runtime.joystick, { x: 0, y: 0 });
  assert.equal(groundHeight(0, 10), 0.16);
});

test("switching preserves both actors and clears movement input", () => {
  const runtime = createRuntime();
  runtime.keys.add("KeyW");
  setSprint(runtime, true);
  stepRuntime(runtime, world, 0.05);
  const position = { x: runtime.x, z: runtime.z };
  switchCharacter(runtime, "mira");
  assert.equal(runtime.active, "mira");
  assert.equal(runtime.keys.size, 0);
  assert.equal(runtime.sprint, false);
  assert.equal(characterState(runtime, "adrian").z, position.z);
  switchCharacter(runtime, "adrian");
  assert.equal(runtime.x, position.x);
  assert.equal(runtime.z, position.z);
});

test("actions finish or persist as appropriate and movement cancels them", () => {
  const runtime = createRuntime();
  playAction(runtime, "TurnLeft");
  const heading = runtime.heading;
  for (let i = 0; i < 20; i++) stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.action, null);
  assert.ok(Math.abs(runtime.heading - heading - Math.PI / 2) < 0.001);
  playAction(runtime, "Sit");
  stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.action, "Sit");
  runtime.keys.add("KeyW");
  stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.action, null);
  assert.equal(runtime.locomotion, "Walk");
  setSprint(runtime, true);
  for (let i = 0; i < 5; i++) stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.locomotion, "Run");
});

test("a nearby hug aligns both actors and ends cleanly", () => {
  const runtime = createRuntime();
  assert.equal(beginHug(runtime, world), null);
  for (let i = 0; i < 15; i++) stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.action, "Hug");
  assert.equal(runtime.partner.action, "Hug");
  assert.ok(Math.abs(Math.hypot(runtime.x - runtime.partner.x, runtime.z - runtime.partner.z) - 0.58) < 0.01);
  for (let i = 0; i < 60; i++) stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.hug, null);
  assert.equal(runtime.action, null);
  runtime.partner.x = runtime.x + 10;
  assert.ok(beginHug(runtime, world));
});

test("keyboard movement accelerates, decelerates and normalizes diagonals", () => {
  const runtime = createRuntime();
  runtime.keys.add("KeyW");
  runtime.keys.add("KeyD");
  const input = movementInput(runtime.keys, { x: 0, y: 0 });
  assert.ok(Math.abs(Math.hypot(input.forward, input.right) - 1) < 1e-6);
  stepRuntime(runtime, world, 0.05);
  assert.ok(Math.hypot(runtime.velocity.x, runtime.velocity.z) > 0);
  assert.ok(Math.hypot(runtime.velocity.x, runtime.velocity.z) < 3.6);
  for (let i = 0; i < 4; i++) stepRuntime(runtime, world, 0.05);
  runtime.keys.clear();
  const z = runtime.z;
  stepRuntime(runtime, world, 0.05);
  assert.notEqual(runtime.z, z);
  for (let i = 0; i < 5; i++) stepRuntime(runtime, world, 0.05);
  assert.equal(Math.hypot(runtime.velocity.x, runtime.velocity.z), 0);
});

test("touch joystick has a dead zone, clamps input and moves independently", () => {
  const rect = { left: 10, top: 20, width: 100, height: 100 };
  assert.deepEqual(joystickPosition(60, 70, rect), { x: 0, y: 0 });
  const stick = joystickPosition(60, -100, rect);
  assert.equal(stick.y, -1);
  assert.deepEqual(movementInput(new Set(), { x: 0.05, y: 0 }), { forward: 0, right: 0 });
  const runtime = createRuntime();
  setJoystick(runtime, stick.x, stick.y);
  const z = runtime.z;
  stepRuntime(runtime, world, 0.05);
  assert.ok(runtime.z < z);
  setJoystick(runtime, 0, 0);
  for (let i = 0; i < 5; i++) stepRuntime(runtime, world, 0.05);
  assert.equal(runtime.locomotion, "Idle");
});

test("contextual bench interaction seats and safely stands the player", () => {
  const runtime = createRuntime();
  const seat = world.seats[0]!;
  runtime.x = seat.x + Math.sin(seat.yaw) * 1.3;
  runtime.z = seat.z + Math.cos(seat.yaw) * 1.3;
  runtime.partner.x = 25;
  assert.equal(nearbyInteraction(runtime, world)?.kind, "sit");
  assert.equal(interact(runtime, world), "Sitting down.");
  assert.equal(runtime.seated, seat.id);
  assert.equal(interact(runtime, world), "Standing up.");
  assert.equal(runtime.seated, null);
  assert.equal(canStand(runtime.x, runtime.z, world.colliders), true);
});

test("camera orbit, zoom and obstacle clearance stay bounded", () => {
  const camera = { yaw: 0, pitch: 0.27, sensitivity: 2 };
  orbitCamera(camera, 10, 1000);
  assert.ok(camera.yaw < 0);
  assert.equal(camera.pitch, 0.9);
  assert.equal(zoomCamera(6, 10000), 10);
  const position = cameraClearance(0, 0, 0, 10, [{ x: 0, z: 5, halfX: 1, halfZ: 1 }]);
  assert.ok(position.z < 3.8 && position.z > 3.5);
  const aboveBench = cameraClearance(0, 0, 0, 10, [{ x: 0, z: 5, halfX: 1, halfZ: 1, height: 1 }]);
  assert.equal(aboveBench.z, 10);
});

test("running cannot tunnel through furniture or buildings", () => {
  const runtime = createRuntime();
  const seat = world.seats[2]!;
  runtime.x = seat.x + Math.sin(seat.yaw) * 3;
  runtime.z = seat.z + Math.cos(seat.yaw) * 3;
  runtime.yaw = seat.yaw;
  runtime.keys.add("KeyW");
  runtime.keys.add("ShiftLeft");
  for (let i = 0; i < 50; i++) {
    stepRuntime(runtime, world, 0.05);
    assert.equal(canStand(runtime.x, runtime.z, world.colliders), true);
  }
  assert.ok(Math.hypot(runtime.x - seat.x, runtime.z - seat.z) < 1);
});
