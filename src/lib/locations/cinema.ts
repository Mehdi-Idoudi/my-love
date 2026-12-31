import { builder, destination } from "./builder";

export function createCinema() {
  const d = destination("cinema", "Cinéma Lumière", "Choose an original short film together in a private screening room.", 360);
  const { add, obstacle, bench } = builder(d);
  add("box", [0, 0.02, 0], [36, 0.28, 32], "#514640");
  add("box", [0, 0.17, 1], [5, 0.04, 29], "#844e47");
  for (const x of [-2.35, 2.35]) for (let z = -12; z < 15; z += 0.65)
    add("cylinder", [x, 0.205, z], [0.14, 0.025, 0.14], "#d8ae72");
  for (const x of [-16, 16]) {
    add("box", [x, 2.6, 0], [0.5, 5.2, 30], "#694e45");
    obstacle(x, 0, 0.25, 15, 5.2);
    for (let z = -13; z <= 13; z += 2) {
      add("box", [x - Math.sign(x) * 0.32, 2.6, z], [0.12, 4.9, 0.4], "#925e50");
      add("box", [x - Math.sign(x) * 0.43, 2.1, z], [0.15, 0.5, 0.24], "#d8ac6b");
    }
  }
  for (const x of [-13.8, 13.8]) for (let z = -12; z <= 12; z += 4) {
    add("box", [x, 0.25, z], [0.28, 0.12, 0.8], "#d6a85f");
  }
  for (const x of [-15.4, 15.4]) for (let z = -12; z <= 12; z += 4)
    add("box", [x, 2.7, z], [0.2, 0.65, 0.32], "#ecc889");
  add("box", [0, 2.6, -14.5], [32, 5.2, 0.5], "#563d39");
  obstacle(0, -14.5, 16, 0.25, 5.2);
  add("box", [0, 5.3, 0], [32, 0.2, 30], "#56433b");
  add("box", [0, 3.05, -14.15], [15.8, 4.3, 0.28], "#b4955d");
  add("box", [0, 0.45, -13.4], [17, 0.55, 1.8], "#6e453a");
  obstacle(0, -13.4, 8.5, 0.9, 0.8);
  for (const x of [-8.7, 8.7]) for (let z = -13.7; z < -10; z += 0.35)
    add("box", [x, 2.8, z], [0.35, 4.8, 0.3], "#78433d");
  for (const x of [-5, 5]) for (const z of [-6, -1, 4]) {
    bench(x, z, Math.PI, `row-${x}-${z}`);
  }
  return d;
}
