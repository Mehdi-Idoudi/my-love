import type { Collider, Instance, Seat, Shape } from "../city/world";

export type DestinationId = "park" | "beach" | "cinema" | "fair";
export type Destination = {
  id: DestinationId; name: string; description: string;
  x: number; z: number; batches: Record<Shape, Instance[]>;
  colliders: Collider[]; seats: Seat[];
};
export const DESTINATION_IDS: DestinationId[] = ["park", "beach", "cinema", "fair"];
export const KIOSK = { x: -5, z: 20 };
export const DESTINATION_HALF = { x: 18, z: 16 };
export const ARRIVAL = { x: 0, z: 11 };
export const isDestination = (v: unknown): v is DestinationId => DESTINATION_IDS.some((id) => id === v);
export function localPoint(d: Destination, x: number, z: number) { return { x: d.x + x, z: d.z + z }; }
export function destinationAt(destinations: Destination[], x: number, z: number) {
  return destinations.find((d) => Math.abs(x - d.x) <= DESTINATION_HALF.x && Math.abs(z - d.z) <= DESTINATION_HALF.z) ?? null;
}
export type LocationContext = { id: DestinationId | ""; kiosk: boolean; returnGate: boolean; fountain: boolean; booth: boolean; wheel: boolean };
export function locationContext(destinations: Destination[], x: number, z: number): LocationContext {
  const d = destinationAt(destinations, x, z);
  const near = (lx: number, lz: number, r: number) => !!d && Math.hypot(x - d.x - lx, z - d.z - lz) <= r;
  return { id: d?.id ?? "", kiosk: !d && Math.hypot(x - KIOSK.x, z - KIOSK.z) <= 3.2,
    returnGate: near(ARRIVAL.x, ARRIVAL.z, 3), fountain: d?.id === "park" && near(0, -3, 4.8),
    booth: d?.id === "fair" && near(-10, -1, 4), wheel: d?.id === "fair" && near(0, -2.1, 2.3) };
}
