import { canStand, type CityWorld } from "./world";
import { restaurantSeat, seatApproach } from "./restaurant";
import { standUp, type CityRuntime } from "./runtime";

export function sitAtTable(actor: CityRuntime, seatId: unknown, others: CityRuntime[], world: CityWorld) {
  const seat = typeof seatId === "string" ? restaurantSeat(seatId) : undefined;
  if (!seat || actor.seated || others.some((other) => other.seated === seat.id)) return false;
  const { obstacles, distance } = seatApproach(seat, actor.x, actor.z, world);
  if (distance > 2.2 || distance < 0.1) return false;
  for (let i = 1; i <= 16; i++) {
    const x = actor.x + (seat.x - actor.x) * i / 16;
    const z = actor.z + (seat.z - actor.z) * i / 16;
    if (!canStand(x, z, obstacles) || others.some((other) => Math.hypot(x - other.x, z - other.z) < 0.6)) return false;
  }
  actor.x = seat.x; actor.z = seat.z; actor.y = 0.12; actor.heading = seat.yaw;
  actor.seated = seat.id; actor.action = "Sit"; actor.actionTime = 0;
  actor.velocity.x = actor.velocity.z = 0;
  return true;
}

export function localDiningAction(type: string, actor: CityRuntime, world: CityWorld, seat?: unknown) {
  if (type === "sit") return sitAtTable(actor, seat, [], world);
  if (type === "stand") return standUp(actor, world);
  if (type === "eat" && actor.seated && actor.action !== "Eat") {
    actor.action = "Eat"; actor.actionTime = 0;
    return true;
  }
  return false;
}
