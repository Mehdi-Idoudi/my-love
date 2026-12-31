import { createPark } from "./park";
import { createBeach } from "./beach";
import { createCinema } from "./cinema";
import { createFair } from "./fair";
import { builder } from "./builder";
export const DESTINATIONS = [createPark(), createBeach(), createCinema(), createFair()];
for (const d of DESTINATIONS) {
  const { add, obstacle } = builder(d);
  add("cylinder", [3.4, 0.9, 11], [0.16, 1.5, 0.16], "#4d5548");
  add("box", [3.4, 1.8, 11], [2.85, 0.76, 0.18], "#526b58");
  obstacle(3.4, 11, 1.35, 0.13, 2.2);
}
export * from "./types";
