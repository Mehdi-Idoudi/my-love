import signLabels from "./sign-labels.json";
import { restaurantColliders } from "./restaurant";
import { DESTINATIONS, DESTINATION_HALF, destinationAt, KIOSK } from "../locations";

export type Shape = "box" | "cylinder" | "cone" | "crown" | "roof" | "arch";
export type Vec3 = [number, number, number];
export type Instance = {
  position: Vec3;
  scale: Vec3;
  rotation: Vec3;
  color: string;
};
export type Collider = { x: number; z: number; halfX: number; halfZ: number; height?: number };
export type Sign = { position: Vec3; yaw: number; width: number; height: number; label: string };
export type Shadow = { x: number; z: number; y: number; width: number; depth: number; yaw: number };
export type Seat = { id: string; x: number; z: number; yaw: number };
export type CityWorld = {
  batches: Record<Shape, Instance[]>;
  colliders: Collider[];
  signs: Sign[];
  shadows: Shadow[];
  seats: Seat[];
};

export const WORLD_BOUNDS = { x: 30, z: 36 };
export const SPAWN = { x: 0, z: 18 };

export function groundHeight(x: number, z: number) {
  if (destinationAt(DESTINATIONS, x, z)) return 0.16;
  if (Math.abs(x) <= 6.8 && z <= -28 && z >= -36) return 0.12;
  if (Math.abs(x) <= 12 && Math.abs(z) <= 15) return 0.16;
  if ((Math.abs(x) >= 21 && Math.abs(x) <= 22.5) || (Math.abs(z) >= 26 && Math.abs(z) <= 28)) return 0.12;
  return 0;
}

export function canStand(x: number, z: number, colliders: Collider[], radius = 0.38) {
  const destination = destinationAt(DESTINATIONS, x, z);
  if (destination) {
    if (Math.abs(x - destination.x) > DESTINATION_HALF.x - radius || Math.abs(z - destination.z) > DESTINATION_HALF.z - radius) return false;
  } else if (Math.abs(x) > WORLD_BOUNDS.x - radius || Math.abs(z) > WORLD_BOUNDS.z - radius) return false;
  return !colliders.some((c) => {
    const dx = Math.max(Math.abs(x - c.x) - c.halfX, 0);
    const dz = Math.max(Math.abs(z - c.z) - c.halfZ, 0);
    return dx * dx + dz * dz < radius * radius;
  });
}

/** Deterministic scene data, shared by rendering, the map and collision. */
export function createCityWorld(): CityWorld {
  const batches: CityWorld["batches"] = { box: [], cylinder: [], cone: [], crown: [], roof: [], arch: [] };
  const colliders: Collider[] = [];
  const signs: Sign[] = [];
  const shadows: Shadow[] = [];
  const seats: Seat[] = [];
  let seed = 9127;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function pick<T>(items: readonly T[]): T {
    return items[Math.floor(random() * items.length)]!;
  }
  function add(shape: Shape, position: Vec3, scale: Vec3, color: string, rotation: Vec3 = [0, 0, 0]) {
    batches[shape].push({ position, scale, color, rotation });
  }
  function obstacle(x: number, z: number, halfX: number, halfZ: number, height = 1.2) {
    colliders.push({ x, z, halfX, halfZ, height });
  }
  function shadow(x: number, z: number, width: number, depth: number, yaw = 0) {
    shadows.push({ x, z, y: groundHeight(x, z) + 0.012, width, depth, yaw });
  }
  function rod(a: Vec3, b: Vec3, width: number, color: string) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz);
    add("cylinder", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [width, length, width], color, [Math.acos(dy / length), Math.atan2(dx, dz), 0]);
  }

  // A continuous street surface, raised pavements and individually tinted stone setts.
  add("box", [0, -0.2, 0], [180, 0.4, 180], "#626763");
  add("box", [0, 0.035, 0], [24.5, 0.07, 30.5], "#847e70");
  const paving = ["#bdb09a", "#b6aa96", "#c2b49e", "#b9ac98"];
  for (let x = -11.25; x < 12; x += 1.5) {
    for (let z = -14.25; z < 15; z += 1.5) {
      add("box", [x, 0.11, z], [1.475, 0.1, 1.475], pick(paving));
    }
  }
  // A darker border makes the square legible from street level.
  for (let z = -15; z <= 15; z += 1) {
    for (const x of [-12.15, 12.15]) add("box", [x, 0.11, z], [0.28, 0.18, 0.97], "#d0c3a9");
  }
  for (let x = -12; x <= 12; x += 1) {
    for (const z of [-15.15, 15.15]) add("box", [x, 0.11, z], [0.97, 0.18, 0.28], "#d0c3a9");
  }
  for (const x of [-21.75, 21.75]) {
    for (let z = -27; z <= 27; z += 1.5) add("box", [x, 0.06, z], [1.5, 0.12, 1.47], pick(paving));
  }
  for (const z of [-27, 27]) {
    for (let x = -21; x <= 21; x += 1.5) add("box", [x, 0.06, z], [1.47, 0.12, 2], pick(paving));
  }
  // Painted crossings and broken center lines on the surrounding street.
  for (const z of [-21, 21]) {
    for (let x = -2.5; x <= 2.5; x += 0.8) add("box", [x, 0.012, z], [0.42, 0.018, 5.2], "#c6c1ae");
    for (let x = -19; x <= 19; x += 4) {
      if (Math.abs(x) > 4) add("box", [x, 0.012, z], [2, 0.018, 0.1], "#b8af94");
    }
  }
  for (const x of [-16.5, 16.5]) {
    for (let z = -2.5; z <= 2.5; z += 0.8) add("box", [x, 0.012, z], [5.2, 0.018, 0.42], "#c6c1ae");
    for (let z = -18; z <= 18; z += 4) {
      if (Math.abs(z) > 4) add("box", [x, 0.012, z], [0.1, 0.018, 2], "#b8af94");
    }
  }

  const walls = ["#d4b18c", "#dfc69e", "#c18e77", "#d5bd9c", "#c9aa91", "#bca995"];
  const roofs = ["#516764", "#596669", "#94634e", "#46585a"];
  const shutters = ["#426e68", "#63765b", "#6e5550", "#4c646b"];
  const labels = signLabels;
  const metal = "#384847", trim = "#ead4ac", glass = "#507078";

  function building(cx: number, cz: number, yaw: number, width: number, depth: number, index: number) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const wall = walls[index % walls.length]!;
    const roof = roofs[(index * 3 + 1) % roofs.length]!;
    const shutter = shutters[(index * 7 + 2) % shutters.length]!;
    const height = 10.6 + (index % 4) * 1.55;
    const local = (x: number, y: number, z: number): Vec3 => [cx + cos * x + sin * z, y, cz - sin * x + cos * z];
    function part(shape: Shape, x: number, y: number, z: number, scale: Vec3, color: string, pitch = 0, extraYaw = 0) {
      add(shape, local(x, y, z), scale, color, [pitch, yaw + extraYaw, 0]);
    }
    const restaurant = cx === 0 && cz === -32;
    if (!restaurant) obstacle(cx, cz, Math.abs(cos) * width / 2 + Math.abs(sin) * depth / 2,
      Math.abs(sin) * width / 2 + Math.abs(cos) * depth / 2, height + 2.5);
    shadow(cx, cz, width + 3.6, depth + 3.6, yaw);
    if (restaurant) {
      part("box", 0, (height + 4) / 2, 0, [width, height - 4, depth], wall);
      part("box", 0, 0.055, 0, [width, 0.13, depth], "#aa8260");
      for (const x of [-6.65, 6.65]) part("box", x, 2, 0, [0.3, 4, 8], wall);
      part("box", 0, 2, -3.9, [width, 4, 0.24], wall);
      for (const side of [-1, 1]) {
        for (const x of [1.95, 6.35]) part("box", side * x, 2, 4, [0.9, 4, 0.32], wall);
        part("box", side * 4.15, 0.33, 4, [3.5, 0.66, 0.32], wall);
        part("box", side * 4.15, 3.65, 4, [3.5, 0.7, 0.32], wall);
        for (const dx of [-1.72, -0.58, 0.58, 1.72])
          part("box", side * 4.15 + dx, 1.98, 4.12, [0.07, 2.64, 0.12], trim);
        for (const y of [0.67, 2.55, 3.3])
          part("box", side * 4.15, y, 4.12, [3.5, 0.07, 0.12], trim);
      }
      colliders.push(...restaurantColliders());
      for (const x of [-1.5, 1.5]) part("box", x, 1.65, 4.2, [0.16, 3.3, 0.22], trim);
      part("box", 0, 3.28, 4.2, [3.2, 0.2, 0.25], trim);
    } else {
      part("box", 0, height / 2, 0, [width, height, depth], wall);
      part("box", 0, 0.35, 0, [width + 0.18, 0.7, depth + 0.18], "#928778");
    }
    part("box", 0, 3.6, restaurant ? depth / 2 : 0,
      [width + 0.28, 0.22, restaurant ? 0.38 : depth + 0.28], trim);
    part("box", 0, height - 0.2, 0, [width + 0.4, 0.25, depth + 0.4], trim);
    part("box", 0, height + 0.08, 0, [width + 0.7, 0.2, depth + 0.7], "#aa967d");
    part("roof", 0, height + 0.17, 0, [width + 0.75, 2.15, depth + 0.75], roof);
    part("box", 0, height + 2.3, 0, [width + 0.7, 0.15, 0.18], roof);
    // Shallow courses catch the light on the tiled roof.
    for (let row = 1; row <= 3; row++) {
      const rz = depth * (0.5 - row * 0.11);
      part("box", 0, height + 0.19 + row * 0.47, rz, [width + 0.7, 0.055, 0.10], "#71807a");
      part("box", 0, height + 0.19 + row * 0.47, -rz, [width + 0.7, 0.055, 0.10], roof);
    }
    for (const dx of [-width * 0.25, width * 0.25]) {
      part("box", dx, height + 1.06, depth * 0.28, [1.35, 1.15, 0.8], wall);
      part("box", dx, height + 1.08, depth * 0.28 + 0.42, [0.8, 0.78, 0.06], glass);
      part("roof", dx, height + 1.62, depth * 0.28, [1.6, 0.48, 1.05], roof);
    }
    part("box", -width * 0.32, height + 1.6, -depth * 0.16, [0.7, 2.1, 0.7], wall);
    part("box", -width * 0.32, height + 2.65, -depth * 0.16, [0.88, 0.2, 0.88], trim);
    const front = depth / 2;
    for (const side of [-1, 1]) {
      for (let y = 4.2; y < height - 0.5; y += 0.7) {
        part("box", side * (width / 2 - 0.26), y, front + 0.045, [0.52, 0.25, 0.13], trim);
      }
    }
    const columns = Math.max(3, Math.floor(width / 2.6));
    const floors = Math.floor((height - 4.1) / 2.65);
    for (let floor = 0; floor < floors; floor++) {
      const y = 5.05 + floor * 2.65;
      if (floor > 0) part("box", 0, y - 1.12, front + 0.05, [width + 0.1, 0.10, 0.18], trim);
      for (let column = 0; column < columns; column++) {
        const x = (column - (columns - 1) / 2) * (width / columns);
        part("box", x, y, front + 0.04, [1.12, 1.73, 0.12], trim);
        part("box", x, y, front + 0.12, [0.88, 1.47, 0.09], random() > 0.79 ? "#b89d70" : glass);
        part("box", x, y, front + 0.18, [0.045, 1.47, 0.06], "#c5b593");
        part("box", x, y + 0.12, front + 0.18, [0.88, 0.045, 0.06], "#c5b593");
        part("box", x, y - 0.9, front + 0.16, [1.35, 0.13, 0.43], trim);
        for (const side of [-1, 1]) {
          part("box", x + side * 0.77, y, front + 0.09, [0.36, 1.5, 0.12], shutter);
          part("box", x + side * 0.77, y + 0.43, front + 0.16, [0.28, 0.055, 0.04], "#879385");
          part("box", x + side * 0.77, y - 0.43, front + 0.16, [0.28, 0.055, 0.04], "#879385");
        }
        if (floor === 0 && column % 2 === 0) {
          part("box", x, y - 0.91, front + 0.39, [1.65, 0.15, 0.85], "#b7a58c");
          part("box", x, y - 0.35, front + 0.77, [1.58, 0.07, 0.07], metal);
          for (const rail of [-0.68, -0.34, 0, 0.34, 0.68])
            part("box", x + rail, y - 0.63, front + 0.77, [0.045, 0.55, 0.045], metal);
        }
        if (floor === 1 && column % 2 === 1) {
          part("box", x, y - 0.82, front + 0.30, [1.35, 0.25, 0.49], "#8a725b");
          for (const dx of [-0.43, 0, 0.43]) {
            part("crown", x + dx, y - 0.62, front + 0.31, [0.42, 0.38, 0.42], "#74854e");
            part("crown", x + dx, y - 0.44, front + 0.35, [0.18, 0.18, 0.18], "#c58a69");
          }
        }
      }
    }
    // Arched shop windows and a central entrance.
    for (const x of [-width * 0.31, 0, width * 0.31]) {
      if (restaurant) continue;
      part("arch", x, 1.9, front + 0.065, [1.85, 2.9, 1], trim);
      part("arch", x, 1.88, front + 0.08, [1.54, 2.63, 1], x === 0 ? shutter : "#405e62");
      part("box", x, 1.73, front + 0.12, [0.07, 2.05, 0.05], "#c5b593");
      part("box", x, 2.25, front + 0.12, [1.48, 0.06, 0.05], "#c5b593");
    }
    // Striped canvas awning over the shopfront.
    for (let stripe = 0; stripe < 16; stripe++) {
      const sw = (width - 0.65) / 16;
      part("box", -width / 2 + 0.325 + sw * (stripe + 0.5), 3.38, front + 0.62,
        [sw + 0.008, 0.085, 1.15], stripe % 2 ? "#e4d3ae" : shutter, 0.3);
      part("box", -width / 2 + 0.325 + sw * (stripe + 0.5), 3.13, front + 1.15,
        [sw + 0.008, 0.22, 0.07], stripe % 2 ? "#e4d3ae" : shutter);
    }
    signs.push({ position: local(0, 3.94, front + 0.21), yaw, width: Math.min(4.8, width * 0.55), height: 0.72, label: restaurant ? labels[0]! : labels[index % 8]! });
    // End-wall windows are visible at the intersections.
    for (const side of [-1, 1]) {
      for (let floor = 0; floor < floors; floor++) {
        for (const z of [-depth * 0.23, depth * 0.23]) {
          part("box", side * (width / 2 + 0.035), 5.05 + floor * 2.65, z, [0.1, 1.7, 1.1], trim);
          part("box", side * (width / 2 + 0.095), 5.05 + floor * 2.65, z, [0.06, 1.45, 0.85], glass);
        }
      }
    }
  }
  let index = 0;
  for (const x of [-14, 0, 14]) building(x, -32, 0, 13.6, 8, index++);
  for (const x of [-14, 0, 14]) building(x, 32, Math.PI, 13.6, 8, index++);
  for (const z of [-19, -5, 9, 23]) building(-26.5, z, Math.PI / 2, 13.4, 8, index++);
  for (const z of [-19, -5, 9, 23]) building(26.5, z, -Math.PI / 2, 13.4, 8, index++);

  // A clock tower gives the square a recognizable landmark.
  add("box", [0, 17.2, -32], [4.1, 6.8, 4.1], "#d8ba92");
  add("box", [0, 17.15, -32], [4.35, 0.17, 4.35], trim);
  for (const x of [-1.85, 1.85]) {
    for (let y = 14.5; y < 20.3; y += 0.65)
      add("box", [x, y, -29.92], [0.35, 0.23, 0.14], trim);
  }
  for (const x of [-0.8, 0.8]) {
    add("arch", [x, 15.95, -29.92], [1.0, 1.9, 1], trim);
    add("arch", [x, 15.95, -29.88], [0.73, 1.6, 1], "#526362");
  }
  add("box", [0, 20.5, -32], [4.65, 0.3, 4.65], trim);
  add("cone", [0, 22.2, -32], [5.1, 3.3, 5.1], "#516764");
  add("cylinder", [0, 24.0, -32], [0.14, 0.75, 0.14], "#aa967d");
  add("crown", [0, 24.4, -32], [0.34, 0.34, 0.34], "#bca577");
  add("cylinder", [0, 18.65, -29.88], [2.5, 0.17, 2.5], "#79694f", [Math.PI / 2, 0, 0]);
  add("cylinder", [0, 18.65, -29.77], [2.23, 0.12, 2.23], "#f1dfb4", [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    add("box", [Math.sin(angle) * 0.88, 18.65 + Math.cos(angle) * 0.88, -29.68],
      [0.065, 0.17, 0.04], metal, [0, 0, -angle]);
  }
  for (const [angle, length] of [[Math.PI / 3, 0.71], [Math.PI * 0.87, 0.49]] as const) {
    add("box", [Math.sin(angle) * length / 2, 18.65 + Math.cos(angle) * length / 2, -29.62],
      [0.09, length, 0.05], metal, [0, 0, -angle]);
  }
  add("crown", [0, 18.65, -29.57], [0.17, 0.17, 0.1], "#a58a58");

  // Fountain, water basins and a small tiered centerpiece.
  const fz = -2;
  // Inlaid stone rings around the fountain.
  for (const radius of [3.25, 3.6]) {
    for (let i = 0; i < 72; i++) {
      const angle = i * Math.PI * 2 / 72;
      add("box", [Math.sin(angle) * radius, 0.168, fz + Math.cos(angle) * radius],
        [radius * Math.PI * 2 / 72 * 0.91, 0.012, 0.13], i % 2 ? "#a99b82" : "#cbbd9f", [0, angle, 0]);
    }
  }
  add("cylinder", [0, 0.25, fz], [5.8, 0.3, 5.8], "#908573");
  add("cylinder", [0, 0.48, fz], [5.4, 0.42, 5.4], "#d5c5a4");
  add("cylinder", [0, 0.705, fz], [4.85, 0.04, 4.85], "#6e9e9d");
  add("cylinder", [0, 0.91, fz], [1.3, 0.4, 1.3], trim);
  add("cylinder", [0, 1.5, fz], [0.55, 1, 0.55], trim);
  add("cylinder", [0, 1.98, fz], [1.9, 0.18, 1.9], trim);
  add("cylinder", [0, 2.08, fz], [1.65, 0.05, 1.65], "#78aaa5");
  add("cylinder", [0, 2.45, fz], [0.32, 0.75, 0.32], trim);
  add("crown", [0, 2.88, fz], [0.42, 0.55, 0.42], "#bca577");
  obstacle(0, fz, 2.65, 2.65, 3.2);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    add("cylinder", [Math.cos(a) * 1.65, 0.74, fz + Math.sin(a) * 1.65], [0.12, 0.025, 0.12], "#a6c5ba");
  }

  function tree(x: number, z: number, size: number) {
    const base = groundHeight(x, z);
    shadow(x + 1.2 * size, z + 1.3 * size, 5.5 * size, 4.1 * size, -0.6);
    shadow(x, z, 1.9, 1.9);
    add("cylinder", [x, base + 0.025, z], [1.7, 0.05, 1.7], "#6e7660");
    add("cylinder", [x, base + 1.4 * size, z], [0.35 * size, 2.8 * size, 0.35 * size], "#69533f");
    rod([x, base + 1.8 * size, z], [x + 0.7 * size, base + 3 * size, z], 0.17 * size, "#69533f");
    const leaf = pick(["#738756", "#83925b", "#657c54", "#92965b"]);
    add("crown", [x, base + 3.8 * size, z], [2.35 * size, 3.05 * size, 2.35 * size], leaf);
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 7 + 0.4;
      const ring = i < 7 ? 1.05 : 0.65;
      const y = i < 7 ? 3.25 + random() * 0.6 : 4.4 + random() * 0.45;
      add("crown", [x + Math.cos(a) * ring * size, base + y * size, z + Math.sin(a) * ring * size],
        [(1.2 + random() * 0.45) * size, (1.5 + random() * 0.5) * size, 1.5 * size], pick([leaf, "#85945e", "#788956"]));
    }
    obstacle(x, z, 0.42, 0.42, 4.8 * size);
  }
  for (const x of [-9, 9]) for (const z of [-11, 0, 11]) tree(x, z, 0.9 + random() * 0.18);
  for (const x of [-20, 20]) for (const z of [-23, -10, 5, 23]) tree(x, z, 0.85 + random() * 0.14);

  function bench(x: number, z: number, yaw: number) {
    seats.push({ id: `bench-${seats.length}`, x, z, yaw });
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const point = (lx: number, y: number, lz: number): Vec3 => [x + cos * lx + sin * lz, y + 0.16, z - sin * lx + cos * lz];
    shadow(x + 0.2, z + 0.2, 3.1, 1.35, yaw);
    for (const lx of [-0.85, 0.85]) {
      add("box", point(lx, 0.26, 0), [0.12, 0.52, 0.55], metal, [0, yaw, 0]);
      add("box", point(lx, 0.78, -0.26), [0.1, 0.85, 0.1], metal, [0, yaw, 0]);
    }
    for (let i = 0; i < 4; i++) add("box", point(0, 0.55, -0.24 + i * 0.16), [2.2, 0.1, 0.13], "#936c48", [0, yaw, 0]);
    for (let i = 0; i < 3; i++) add("box", point(0, 0.76 + i * 0.18, -0.28), [2.2, 0.13, 0.09], "#936c48", [0, yaw, 0]);
    obstacle(x, z, Math.abs(cos) * 1.1 + Math.abs(sin) * 0.35, Math.abs(sin) * 1.1 + Math.abs(cos) * 0.35);
  }
  bench(-5, -2, Math.PI / 2); bench(5, -2, -Math.PI / 2);
  bench(-5, 7, Math.PI / 2); bench(5, 7, -Math.PI / 2);
  bench(0, -10, 0);

  function lamp(x: number, z: number) {
    const y = groundHeight(x, z);
    shadow(x + 0.35, z + 0.4, 1.2, 2.2, -0.6);
    add("cylinder", [x, y + 0.12, z], [0.55, 0.24, 0.55], metal);
    add("cylinder", [x, y + 1.85, z], [0.13, 3.6, 0.13], metal);
    add("cylinder", [x, y + 3.55, z], [0.53, 0.12, 0.53], metal);
    add("box", [x, y + 3.9, z], [0.39, 0.6, 0.39], "#e8bd72");
    for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2])
      add("box", [x + dx, y + 3.9, z + dz], [0.045, 0.65, 0.045], metal);
    add("cone", [x, y + 4.3, z], [0.8, 0.38, 0.8], metal);
    obstacle(x, z, 0.22, 0.22, 4.4);
  }
  for (const x of [-11, 11]) for (const z of [-14, -5, 5, 14]) lamp(x, z);
  shadow(0.35, -1.7, 7.4, 6.8);
  // Two small café terraces with shaded bistro tables.
  for (const x of [-6.3, 6.3]) {
    const z = -8.2;
    shadow(x + 0.6, z + 0.6, 4.5, 3.7, -0.6);
    add("cylinder", [x, 0.28, z], [0.8, 0.2, 0.8], metal);
    add("cylinder", [x, 0.68, z], [0.15, 0.8, 0.15], metal);
    add("cylinder", [x, 1.08, z], [1.55, 0.14, 1.55], "#a78158");
    add("cylinder", [x, 1.9, z], [0.09, 3.5, 0.09], "#725c45");
    add("cone", [x, 3.55, z], [3.8, 0.76, 3.8], x < 0 ? "#d7c397" : "#b1b38b");
    add("cylinder", [x, 3.18, z], [3.7, 0.13, 3.7], x < 0 ? "#bba67e" : "#919b73");
    for (const side of [-1, 1]) {
      const sx = x + side * 1.15;
      add("cylinder", [sx, 0.63, z], [0.58, 0.13, 0.58], "#a78158");
      for (const dz of [-0.19, 0.19]) add("box", [sx, 0.39, z + dz], [0.38, 0.45, 0.07], metal);
      add("box", [sx + side * 0.22, 0.87, z], [0.08, 0.55, 0.52], "#a78158");
      obstacle(sx, z, 0.3, 0.3);
    }
    obstacle(x, z, 0.65, 0.65);
  }
  for (const x of [-13, 13]) {
    const z = 15.5;
    add("cylinder", [x, 1.3, z], [0.13, 2.6, 0.13], metal);
    add("box", [x, 2.45, z], [1.35, 0.55, 0.1], "#3c645b");
    signs.push({ position: [x, 2.45, z + 0.06], yaw: 0, width: 1.25, height: 0.43, label: labels[x < 0 ? 8 : 9]! });
    obstacle(x, z, 0.15, 0.15, 2.7);
  }
  // Planters and low flowering borders at the square entrances.
  for (const z of [-13, 13]) {
    for (const x of [-5, 5]) {
      add("box", [x, 0.37, z], [2.7, 0.43, 0.8], "#9a8870");
      add("box", [x, 0.59, z], [2.45, 0.08, 0.6], "#586244");
      for (let n = 0; n < 8; n++) {
        add("crown", [x - 1.05 + n * 0.3, 0.78 + random() * 0.12, z], [0.43, 0.44, 0.48], pick(["#87935d", "#788650"]));
        if (n % 2 === 0) add("crown", [x - 1.05 + n * 0.3, 1.05, z], [0.24, 0.24, 0.24], pick(["#d4a178", "#bd856a", "#ddbc7f"]));
      }
      obstacle(x, z, 1.35, 0.4);
    }
  }
  // Garlands suspended between the square's street lamps.
  for (const z of [-14, 5, 14]) {
    const cableY = (t: number) => 4.35 - Math.sin(t * Math.PI) * 0.72;
    for (let i = 0; i < 22; i++) {
      const t0 = i / 22, t1 = (i + 1) / 22;
      const x0 = -11 + t0 * 22, x1 = -11 + t1 * 22;
      const y0 = cableY(t0), y1 = cableY(t1);
      const length = Math.hypot(x1 - x0, y1 - y0);
      add("cylinder", [(x0 + x1) / 2, (y0 + y1) / 2, z], [0.025, length + 0.02, 0.025],
        "#675544", [0, 0, Math.atan2(-(x1 - x0), y1 - y0)]);
      const x = x0 + 0.5, y = cableY((i + 0.5) / 22);
      add("cylinder", [x, y - 0.08, z], [0.035, 0.16, 0.035], "#675544");
      add("crown", [x, y - 0.2, z], [0.18, 0.23, 0.18], i % 3 ? "#f3cf89" : "#e7a491");
      if (i % 6 === 3) {
        add("crown", [x - 0.065, y - 0.39, z], [0.14, 0.14, 0.1], "#c98683");
        add("crown", [x + 0.065, y - 0.39, z], [0.14, 0.14, 0.1], "#c98683");
        add("cone", [x, y - 0.49, z], [0.23, 0.2, 0.11], "#c98683", [0, 0, Math.PI]);
      }
    }
  }
  // Pressed petals around the fountain and flower boxes at the café windows.
  for (let i = 0; i < 80; i++) {
    const a = i * 2.39996, r = 3.8 + (i % 7) * 0.13;
    add("crown", [Math.sin(a) * r, 0.18, -2 + Math.cos(a) * r],
      [0.11, 0.035, 0.075], i % 2 ? "#d29b91" : "#e4b6a0", [0, a, 0]);
  }
  for (const x of [-4.15, 4.15]) {
    add("box", [x, 0.63, -27.7], [3.6, 0.24, 0.45], "#896b50");
    for (let i = 0; i < 15; i++) {
      const px = x - 1.6 + i * 0.23;
      add("crown", [px, 0.83, -27.68], [0.32, 0.3, 0.33], "#748358");
      add("crown", [px, 1.0 + (i % 2) * 0.05, -27.65], [0.17, 0.18, 0.17], i % 3 ? "#c98d80" : "#e3ba83");
    }
  }
  // Sunlit flower urns along the edges of the square.
  for (const x of [-10.4, 10.4]) for (const z of [-8, 8]) {
    const y = groundHeight(x, z);
    add("cylinder", [x, y + 0.12, z], [0.85, 0.24, 0.85], "#98785e");
    add("cylinder", [x, y + 0.42, z], [0.66, 0.42, 0.66], "#b98e70");
    add("cylinder", [x, y + 0.65, z], [0.91, 0.12, 0.91], "#d1aa86");
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const px = x + Math.cos(a) * 0.3, pz = z + Math.sin(a) * 0.3;
      add("crown", [px, y + 0.82, pz], [0.3, 0.32, 0.3], "#79925d");
      add("crown", [px, y + 1.0 + (i % 2) * 0.08, pz], [0.19, 0.2, 0.19],
        ["#d99092", "#e8bb82", "#c6819c"][i % 3]!);
    }
    obstacle(x, z, 0.45, 0.45, 1.2);
    shadow(x + 0.2, z + 0.2, 1.7, 1.5);
  }
  // Travel kiosk stays in the square. Destination geometry is streamed separately.
  add("box", [KIOSK.x, 0.25, KIOSK.z], [1.7, 0.35, 1.1], "#86745f");
  add("box", [KIOSK.x, 1.1, KIOSK.z], [0.22, 1.7, 0.22], metal);
  add("box", [KIOSK.x, 1.85, KIOSK.z], [1.5, 0.72, 0.18], "#45665a");
  add("crown", [KIOSK.x, 2.3, KIOSK.z], [0.24, 0.24, 0.24], "#d6b577");
  obstacle(KIOSK.x, KIOSK.z, 0.7, 0.4, 2.4);
  colliders.push(...DESTINATIONS.flatMap((d) => d.colliders));
  seats.push(...DESTINATIONS.flatMap((d) => d.seats));
  return { batches, colliders, signs, shadows, seats };
}

