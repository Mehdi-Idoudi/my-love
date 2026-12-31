import type { Collider, CityWorld, Seat } from "./world";

export const RESTAURANT_NAME = "Café Bellune";
export const MENU = {
  dishes: [
    { id: "risotto", name: "Wild mushroom risotto", description: "Parmesan, thyme and woodland mushrooms" },
    { id: "gnocchi", name: "Garden gnocchi", description: "Basil, tomato and ricotta" },
    { id: "salmon", name: "Herb-roasted salmon", description: "Lemon butter and seasonal greens" },
  ],
  drinks: [
    { id: "lemonade", name: "Citrus lemonade", description: "Fresh lemon and sparkling water" },
    { id: "coffee", name: "Café crème", description: "Espresso with warm milk" },
    { id: "berry", name: "Berry spritz", description: "Blackcurrant and sparkling water" },
  ],
} as const;
export type Dish = typeof MENU.dishes[number]["id"];
export type Drink = typeof MENU.drinks[number]["id"];
export type RestaurantSeat = Seat & { table: string; exitX: number; exitZ: number };
export type Table = { id: string; x: number; z: number; seats: [RestaurantSeat, RestaurantSeat] };
export const TABLES: Table[] = [-4, 0, 4].map((x, i) => {
  const id = `table-${i + 1}`, z = -32;
  const seat = (side: number): RestaurantSeat => ({
    id: `${id}-${side < 0 ? "left" : "right"}`, table: id,
    x: x + side * 1.2, z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2,
    exitX: x + side * 1.2, exitZ: z + 1,
  });
  return { id, x, z, seats: [seat(-1), seat(1)] };
});
export const RESTAURANT_SEATS = TABLES.flatMap((table) => table.seats);
export function restaurantColliders(): Collider[] {
  return [
    { x: -6.65, z: -32, halfX: 0.15, halfZ: 4, height: 4 },
    { x: 6.65, z: -32, halfX: 0.15, halfZ: 4, height: 4 },
    { x: 0, z: -35.9, halfX: 6.7, halfZ: 0.12, height: 4 },
    { x: -4.1, z: -28, halfX: 2.6, halfZ: 0.16, height: 4 },
    { x: 4.1, z: -28, halfX: 2.6, halfZ: 0.16, height: 4 },
    { x: 0, z: -35.35, halfX: 3.1, halfZ: 0.43, height: 1.15 },
    ...TABLES.flatMap((t) => [
      { x: t.x, z: t.z, halfX: 0.68, halfZ: 0.68, height: 0.9 },
      ...t.seats.map((s) => ({ x: s.x, z: s.z, halfX: 0.28, halfZ: 0.28, height: 1.1 })),
    ]),
  ];
}
export function restaurantSeat(id: string | null | undefined) {
  return RESTAURANT_SEATS.find((seat) => seat.id === id);
}
export function nearbyTable(x: number, z: number) {
  let nearest: Table | null = null;
  let distance = 3.2;
  for (const table of TABLES) {
    const d = Math.hypot(x - table.x, z - table.z);
    if (d < distance) { nearest = table; distance = d; }
  }
  return nearest;
}
export function seatApproach(seat: RestaurantSeat, x: number, z: number, world: CityWorld) {
  const obstacles = world.colliders.filter((c) => Math.abs(c.x - seat.x) > 0.01 || Math.abs(c.z - seat.z) > 0.01);
  return { obstacles, distance: Math.hypot(x - seat.x, z - seat.z) };
}
export const isDish = (v: unknown): v is Dish => MENU.dishes.some((item) => item.id === v);
export const isDrink = (v: unknown): v is Drink => MENU.drinks.some((item) => item.id === v);
export type RestaurantView = {
  inviteFrom: string; inviteTo: string; inviteSeat: string;
  orders: { table: string; dish: string; drink: string; phase: string; version: number }[];
};
export const EMPTY_RESTAURANT: RestaurantView = { inviteFrom: "", inviteTo: "", inviteSeat: "", orders: [] };
export type DiningContext = { inside: boolean; table: string; seat: string; seated: string };
export function diningContext(x: number, z: number, seated: string | null): DiningContext {
  const own = restaurantSeat(seated);
  const table = own ? TABLES.find((t) => t.id === own.table) : nearbyTable(x, z);
  const seat = table?.seats.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  return {
    inside: Math.abs(x) < 9 && z < -25 && z > -36,
    table: table?.id ?? "",
    seat: seat && Math.hypot(seat.x - x, seat.z - z) <= 2.2 ? seat.id : "",
    seated: own?.id ?? "",
  };
}
