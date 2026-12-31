import type { CityWorld } from "../src/lib/city/world";
import { EMPTY_RESTAURANT, isDish, isDrink, restaurantSeat, TABLES, type RestaurantSeat, type RestaurantView } from "../src/lib/city/restaurant";
import { standUp, type CityRuntime } from "../src/lib/city/runtime";
import { sitAtTable } from "../src/lib/city/restaurant-seating";

type Actors = Map<string, CityRuntime>;

/** All seats, invitations and meals are owned by the room simulation. */
export class RestaurantMachine {
  view: RestaurantView = { ...EMPTY_RESTAURANT, orders: [] };
  private inviteAge = 0;
  private version = 0;
  private meals = new Map<string, { age: number; empty: number }>();

  private available(seat: RestaurantSeat, actors: Actors, id: string) {
    return ![...actors].some(([key, actor]) => key !== id && actor.seated === seat.id);
  }
  sit(id: string, seatId: unknown, actors: Actors, world: CityWorld) {
    const actor = actors.get(id);
    return !!actor && sitAtTable(actor, seatId, [...actors].filter(([key]) => key !== id).map(([, a]) => a), world);
  }
  stand(id: string, actors: Actors, world: CityWorld) {
    const actor = actors.get(id);
    if (!actor || !restaurantSeat(actor.seated)) return false;
    const partner = [...actors].find(([key]) => key !== id)?.[1];
    if (partner) { actor.partner.x = partner.x; actor.partner.z = partner.z; }
    return standUp(actor, world);
  }
  invite(id: string, seatId: unknown, actors: Actors) {
    const actor = actors.get(id), other = [...actors].find(([key]) => key !== id);
    const seat = typeof seatId === "string" ? restaurantSeat(seatId) : undefined;
    const own = restaurantSeat(actor?.seated);
    if (this.view.inviteTo || !actor || !other || !seat || !own || own.table !== seat.table ||
      other[1].seated || !this.available(seat, actors, other[0]) ||
      Math.hypot(other[1].x - seat.x, other[1].z - seat.z) > 2.2) return false;
    this.view.inviteFrom = id; this.view.inviteTo = other[0]; this.view.inviteSeat = seat.id;
    this.inviteAge = 0;
    return true;
  }
  answer(id: string, accept: unknown, actors: Actors, world: CityWorld) {
    if (id !== this.view.inviteTo || typeof accept !== "boolean") return false;
    const seat = this.view.inviteSeat;
    const valid = !accept || this.sit(id, seat, actors, world);
    this.clearInvite();
    return valid;
  }
  cancel(id: string) {
    if (id !== this.view.inviteFrom && id !== this.view.inviteTo) return false;
    this.clearInvite(); return true;
  }
  private clearInvite() { this.view.inviteFrom = ""; this.view.inviteTo = ""; this.view.inviteSeat = ""; this.inviteAge = 0; }
  order(id: string, dish: unknown, drink: unknown, actors: Actors) {
    const seat = restaurantSeat(actors.get(id)?.seated);
    if (!seat || !isDish(dish) || !isDrink(drink) || this.view.orders.some((o) => o.table === seat.table)) return false;
    this.view.orders.push({ table: seat.table, dish, drink, phase: "preparing", version: ++this.version });
    this.meals.set(seat.table, { age: 0, empty: 0 });
    return true;
  }
  eat(id: string, actors: Actors) {
    const actor = actors.get(id), seat = restaurantSeat(actor?.seated);
    if (!actor || !seat || actor.action === "Eat" || !this.view.orders.some((o) => o.table === seat.table && o.phase === "served")) return false;
    actor.action = "Eat"; actor.actionTime = 0; return true;
  }
  clear(id: string, actors: Actors) {
    const seat = restaurantSeat(actors.get(id)?.seated);
    if (!seat || [...actors.values()].some((a) => restaurantSeat(a.seated)?.table === seat.table && a.action === "Eat")) return false;
    this.view.orders = this.view.orders.filter((o) => o.table !== seat.table);
    this.meals.delete(seat.table); return true;
  }
  disconnect() { this.clearInvite(); }
  tick(dt: number, actors: Actors) {
    if (this.view.inviteTo) {
      this.inviteAge += dt;
      const from = actors.get(this.view.inviteFrom), to = actors.get(this.view.inviteTo);
      const seat = restaurantSeat(this.view.inviteSeat);
      if (this.inviteAge > 12 || !from || !to || !seat || restaurantSeat(from.seated)?.table !== seat.table ||
        to.seated || Math.hypot(to.x - seat.x, to.z - seat.z) > 2.2) this.clearInvite();
    }
    for (const table of TABLES) {
      const meal = this.meals.get(table.id), order = this.view.orders.find((o) => o.table === table.id);
      if (!meal || !order) continue;
      meal.age += dt;
      if (order.phase === "preparing" && meal.age >= 3) order.phase = "served";
      const occupied = [...actors.values()].some((a) => restaurantSeat(a.seated)?.table === table.id);
      meal.empty = occupied ? 0 : meal.empty + dt;
      if (meal.empty >= 30) {
        this.view.orders = this.view.orders.filter((o) => o.table !== table.id);
        this.meals.delete(table.id);
      }
    }
  }
}
