import type { Shape, Vec3 } from "../city/world";
import type { Destination, DestinationId } from "./types";

export function destination(id: DestinationId, name: string, description: string, x: number): Destination {
  return { id, name, description, x, z: 0, batches: { box: [], cylinder: [], cone: [], crown: [], roof: [], arch: [] }, colliders: [], seats: [] };
}
export function builder(d: Destination) {
  function add(shape: Shape, p: Vec3, scale: Vec3, color: string, yaw = 0) {
    d.batches[shape].push({ position: [d.x + p[0], p[1], d.z + p[2]], scale, rotation: [0, yaw, 0], color });
  }
  function obstacle(x: number, z: number, halfX: number, halfZ: number, height = 1.5) {
    d.colliders.push({ x: d.x + x, z: d.z + z, halfX, halfZ, height });
  }
  function bench(x: number, z: number, yaw: number, id: string) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const p = (lx: number, y: number, lz: number): Vec3 => [x + cos * lx + sin * lz, y, z - sin * lx + cos * lz];
    for (const lx of [-0.85, 0.85]) {
      add("box", p(lx, 0.28, 0), [0.12, 0.5, 0.55], "#414b43", yaw);
      add("box", p(lx, 0.82, -0.27), [0.1, 0.9, 0.1], "#414b43", yaw);
    }
    for (let i = 0; i < 4; i++) add("box", p(0, 0.58, -0.24 + i * 0.16), [2.2, 0.1, 0.13], "#a67b51", yaw);
    for (let i = 0; i < 3; i++) add("box", p(0, 0.8 + i * 0.18, -0.28), [2.2, 0.13, 0.09], "#a67b51", yaw);
    d.seats.push({ id: `${d.id}-${id}`, x: d.x + x, z: d.z + z, yaw });
    obstacle(x, z, Math.abs(cos) * 1.1 + Math.abs(sin) * 0.35, Math.abs(sin) * 1.1 + Math.abs(cos) * 0.35);
  }
  function tree(x: number, z: number, size = 1, palm = false) {
    add("cylinder", [x, 1.45 * size, z], [0.3 * size, 2.9 * size, 0.3 * size], "#795b42");
    if (palm) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        add("crown", [x + Math.cos(a) * 0.8 * size, 3.05 * size, z + Math.sin(a) * 0.8 * size],
          [2.0 * size, 0.45 * size, 0.65 * size], "#738a53", -a);
      }
    } else for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 6, r = i === 6 ? 0 : 0.75 * size;
      add("crown", [x + Math.cos(a) * r, (i === 6 ? 3.8 : 3.15) * size, z + Math.sin(a) * r],
        [2.0 * size, 2.25 * size, 2.0 * size], i % 2 ? "#81915d" : "#708453");
    }
    obstacle(x, z, 0.34, 0.34, 3.7 * size);
  }
  function lamp(x: number, z: number) {
    add("cylinder", [x, 1.8, z], [0.12, 3.5, 0.12], "#42514b");
    add("box", [x, 3.55, z], [0.38, 0.55, 0.38], "#e9bf78");
    add("cone", [x, 3.92, z], [0.65, 0.28, 0.65], "#42514b");
    obstacle(x, z, 0.17, 0.17, 4);
  }
  return { add, obstacle, bench, tree, lamp };
}
