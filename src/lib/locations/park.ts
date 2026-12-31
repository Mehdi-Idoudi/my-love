import { builder, destination } from "./builder";

export function createPark() {
  const d = destination("park", "Jardin des Sources", "A quiet garden with a dancing fountain and ducks.", 120);
  const { add, obstacle, bench, tree, lamp } = builder(d);
  add("box", [0, 0.02, 0], [36, 0.28, 32], "#829060");
  add("box", [0, 0.155, 0], [3.2, 0.03, 31], "#c5b699");
  add("box", [0, 0.155, -3], [32, 0.03, 3.2], "#c5b699");
  add("cylinder", [0, 0.17, -3], [8.2, 0.04, 8.2], "#b3a58a");
  add("cylinder", [0, 0.36, -3], [5.5, 0.4, 5.5], "#b6a184");
  add("cylinder", [0, 0.6, -3], [5.1, 0.08, 5.1], "#6d9992");
  add("cylinder", [0, 1.15, -3], [0.55, 1.1, 0.55], "#d0b998");
  add("cylinder", [0, 1.72, -3], [2.1, 0.19, 2.1], "#c8af8d");
  add("crown", [0, 2.05, -3], [0.42, 0.55, 0.42], "#c5a66b");
  obstacle(0, -3, 2.65, 2.65, 2.3);
  bench(-6, -3, Math.PI / 2, "west"); bench(6, -3, -Math.PI / 2, "east");
  bench(-5, 6, Math.PI, "south-west"); bench(5, 6, Math.PI, "south-east");
  for (const x of [-14, 14]) for (const z of [-12, -5, 3, 11]) tree(x, z, 0.9 + (z + 12) % 3 * 0.07);
  for (const x of [-9, 9]) for (const z of [-12, 11]) tree(x, z, 0.92);
  for (const x of [-3.2, 3.2]) for (const z of [-10, 3, 10]) lamp(x, z);
  // A flowering arch over the garden walk.
  for (const x of [-2.55, 2.55]) {
    add("cylinder", [x, 1.85, 8], [0.18, 3.4, 0.18], "#6e7950");
    obstacle(x, 8, 0.2, 0.2, 3.6);
    for (let y = 0.45; y < 3.8; y += 0.3) {
      add("crown", [x + Math.sin(y * 8) * 0.17, y, 8], [0.42, 0.4, 0.42], "#728651");
      add("crown", [x + Math.cos(y * 8) * 0.2, y + 0.1, 8.12], [0.2, 0.2, 0.2], "#d29a8c");
    }
  }
  for (let i = 0; i <= 18; i++) {
    const x = -2.55 + i * 5.1 / 18, y = 3.45 + Math.sin(i * Math.PI / 18) * 0.8;
    add("crown", [x, y, 8], [0.54, 0.5, 0.55], "#788958");
    add("crown", [x, y + 0.12, 8.2], [0.22, 0.22, 0.22], i % 2 ? "#d29a8c" : "#e1b595");
  }
  for (const x of [-11, 11]) for (let z = -10; z < 12; z += 1.2) {
    add("crown", [x, 0.39, z], [0.8, 0.5, 0.95], "#718553");
    add("crown", [x, 0.64, z], [0.24, 0.22, 0.24], z % 2 > 0 ? "#c29177" : "#d1ad78");
  }
  for (const x of [-8.5, 8.5]) for (const z of [-8, 6]) {
    add("cylinder", [x, 0.25, z], [2.8, 0.16, 2.8], "#aa9779");
    add("cylinder", [x, 0.34, z], [2.48, 0.08, 2.48], "#65764e");
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, r = i % 2 ? 0.64 : 0.94;
      add("crown", [x + Math.cos(a) * r, 0.48, z + Math.sin(a) * r], [0.42, 0.32, 0.42], "#789052");
      add("crown", [x + Math.cos(a) * r, 0.66, z + Math.sin(a) * r], [0.2, 0.17, 0.2], i % 2 ? "#c88c78" : "#d5b27c");
    }
    obstacle(x, z, 1.25, 1.25, 0.7);
  }
  for (let z = -14; z <= 15; z += 1.2) for (const x of [-1.48, 1.48])
    add("box", [x, 0.178, z], [0.13, 0.018, 1.08], "#a69679");
  return d;
}
