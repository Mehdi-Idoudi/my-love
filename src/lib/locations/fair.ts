import { builder, destination } from "./builder";

export function createFair() {
  const d = destination("fair", "Bellune Fair", "Ride the Ferris wheel and play the lantern memory game.", 480);
  const { add, obstacle, bench, lamp } = builder(d);
  add("box", [0, 0.02, 0], [36, 0.28, 32], "#b49a79");
  add("box", [0, 0.17, 3], [32, 0.04, 4], "#c3ad8a");
  add("box", [0, 0.17, 0], [15, 0.04, 16], "#9a7359");
  for (const x of [-3.6, 3.6]) {
    add("box", [x, 0.37, -4.5], [1.2, 0.4, 3.7], "#6b5143");
    obstacle(x, -4.5, 0.6, 1.85);
  }
  add("box", [0, 0.35, -5.1], [7.6, 0.36, 0.65], "#705342");
  obstacle(0, -5.1, 3.8, 0.35);
  // Lantern game booth, clear approach from the promenade.
  add("box", [-10, 0.7, -1], [4.4, 1.1, 2.3], "#526a58");
  add("box", [-10, 1.3, -1], [4.7, 0.16, 2.6], "#a27a51");
  for (const x of [-12, -8]) add("cylinder", [x, 2.05, -1.7], [0.14, 3.5, 0.14], "#71553f");
  add("roof", [-10, 3.7, -1], [5.1, 1, 3.2], "#8a5849");
  for (let i = 0; i < 4; i++) add("crown", [-11.4 + i * 0.95, 1.65, -0.5], [0.45, 0.5, 0.45], ["#d4a45f", "#a96553", "#668a75", "#698e9b"][i]!);
  obstacle(-10, -1, 2.35, 1.3, 3.7);
  for (const x of [-15, 15]) for (const z of [-10, 0, 11]) lamp(x, z);
  bench(10, 3, -Math.PI / 2, "east"); bench(10, -7, -Math.PI / 2, "north-east");
  for (const x of [-14, 14]) for (let z = -12; z <= 12; z += 1.5) {
    add("cylinder", [x, 0.7, z], [0.07, 1.1, 0.07], "#725943");
    add("crown", [x, 1.31, z], [0.23, 0.27, 0.23], z % 3 ? "#d1a25e" : "#b97764");
  }
  return d;
}
