import { builder, destination } from "./builder";

export function createBeach() {
  const d = destination("beach", "Mirage Bay", "A seaside promenade facing the evening sun.", 240);
  const { add, obstacle, bench, tree, lamp } = builder(d);
  add("box", [0, 0.02, 0], [36, 0.28, 32], "#cbb38a");
  add("box", [0, 0.17, 5], [35.5, 0.05, 20], "#b59b7d");
  for (let x = -17; x <= 17; x += 1) add("box", [x, 0.198, 5], [0.025, 0.01, 19.8], "#927d66");
  add("box", [0, 0.17, -11], [35.5, 0.05, 9], "#6e9c9c");
  for (let x = -16; x <= 16; x += 2) for (const z of [-14, -11, -8])
    add("box", [x, 0.202, z + Math.sin(x) * 0.3], [1.2, 0.012, 0.055], "#a0b9af");
  obstacle(0, -11.5, 18, 4.5, 0.3);
  for (let x = -17; x <= 17; x += 1.4) {
    add("cylinder", [x, 0.7, -6.5], [0.09, 1.1, 0.09], "#48584f");
    add("box", [x + 0.7, 1.2, -6.5], [1.4, 0.09, 0.09], "#48584f");
  }
  for (const x of [-11, -5, 5, 11]) bench(x, -3.8, Math.PI, `view-${x}`);
  for (const x of [-15, 15]) for (const z of [0, 7, 13]) tree(x, z, 1, true);
  for (const x of [-8, 8]) for (const z of [2, 10]) lamp(x, z);
  for (const x of [-12, 12]) {
    add("box", [x, 0.24, 5], [2.7, 0.08, 9], "#a48b70");
    for (let z = 1; z < 10; z += 1.4)
      add("box", [x, 0.29, z], [2.6, 0.025, 0.08], "#c7ad8b");
  }
  // Small lanterns along the promenade's rail.
  for (let x = -16; x <= 16; x += 2) {
    add("cylinder", [x, 1.34, -6.5], [0.08, 0.24, 0.08], "#665541");
    add("crown", [x, 1.52, -6.5], [0.23, 0.27, 0.23], "#edc58a");
  }
  return d;
}
