import { WORLD_BOUNDS, type Collider } from "./world";

export function orbitCamera(camera: { yaw: number; pitch: number; sensitivity: number }, dx: number, dy: number) {
  camera.yaw -= dx * 0.006 * camera.sensitivity;
  camera.pitch = Math.max(0.08, Math.min(0.9, camera.pitch + dy * 0.005 * camera.sensitivity));
}

export function zoomCamera(distance: number, wheelDelta: number) {
  return Math.max(3.5, Math.min(10, distance + wheelDelta * 0.008));
}

/** Sweep a small camera footprint from the player toward the desired position. */
export function cameraClearance(x: number, z: number, targetX: number, targetZ: number, colliders: Collider[], eyeY = 1.5, cameraY = 3.3) {
  const dx = targetX - x, dz = targetZ - z;
  let fraction = 1;
  for (const [origin, delta, bound] of [[x, dx, WORLD_BOUNDS.x - 0.2], [z, dz, WORLD_BOUNDS.z - 0.2]]) {
    if (delta! > 0) fraction = Math.min(fraction, (bound! - origin!) / delta!);
    if (delta! < 0) fraction = Math.min(fraction, (-bound! - origin!) / delta!);
  }
  for (const c of colliders) {
    const minX = c.x - c.halfX - 0.2, maxX = c.x + c.halfX + 0.2;
    const minZ = c.z - c.halfZ - 0.2, maxZ = c.z + c.halfZ + 0.2;
    // A seated player starts inside the bench collider.
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) continue;
    let near = 0, far = 1;
    if (Math.abs(dx) < 1e-8) { if (x < minX || x > maxX) continue; }
    else {
      const a = (minX - x) / dx, b = (maxX - x) / dx;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (Math.abs(dz) < 1e-8) { if (z < minZ || z > maxZ) continue; }
    else {
      const a = (minZ - z) / dz, b = (maxZ - z) / dz;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (near <= far) {
      const rayY = eyeY + (cameraY - eyeY) * near;
      if (rayY <= (c.height ?? Infinity) + 0.3) fraction = Math.min(fraction, Math.max(0, near - 0.015));
    }
  }
  fraction = Math.max(0, fraction);
  return { x: x + dx * fraction, z: z + dz * fraction };
}
