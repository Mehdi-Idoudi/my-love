"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { MENU, RESTAURANT_SEATS, restaurantSeat, type DiningContext, type RestaurantView } from "@/lib/city/restaurant";
import { localDiningAction } from "@/lib/city/restaurant-seating";
import type { CityRuntime } from "@/lib/city/runtime";
import type { CityWorld } from "@/lib/city/world";
import { sendRoom, type SessionView } from "@/lib/networking/session";

export function RestaurantControls({ context, session, online, runtime, world, localOrders, setLocalOrders }: {
  context: DiningContext; session: SessionView; online: boolean; runtime: CityRuntime; world: CityWorld;
  localOrders: RestaurantView["orders"]; setLocalOrders: Dispatch<SetStateAction<RestaurantView["orders"]>>;
}) {
  const [open, setOpen] = useState(false);
  const [dish, setDish] = useState<string>(MENU.dishes[0].id);
  const [drink, setDrink] = useState<string>(MENU.drinks[0].id);
  const [message, setMessage] = useState("");
  const restaurant = online ? session.restaurant : { inviteFrom: "", inviteTo: "", inviteSeat: "", orders: localOrders };
  const incoming = !!restaurant.inviteTo && restaurant.inviteTo === session.selfId;
  const seated = restaurantSeat(context.seated);
  const table = seated?.table ?? context.table;
  const order = restaurant.orders.find((o) => o.table === table);
  const partner = session.players.find((p) => p.id !== session.selfId)?.name ?? "Your partner";
  const busy = online && (session.status !== "connected" || session.pair.phase !== "idle");
  useEffect(() => {
    if (!incoming) return;
    const timer = window.setTimeout(() => setOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, [incoming]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);
  const preparing = localOrders.some((o) => o.phase === "preparing");
  useEffect(() => {
    if (!preparing) return;
    const timer = window.setTimeout(() => setLocalOrders((orders) => orders.map((o) => ({ ...o, phase: "served" }))), 3000);
    return () => window.clearTimeout(timer);
  }, [preparing, setLocalOrders]);
  function act(type: string, extra: Record<string, unknown> = {}) {
    if (online) { sendRoom("restaurant", { type, ...extra }); return; }
    if (type === "sit") {
      if (!localDiningAction(type, runtime, world, extra.seat)) setMessage("Approach the chair from the aisle.");
    } else if (type === "stand") {
      if (!localDiningAction(type, runtime, world)) setMessage("There is no room to stand here.");
    } else if (type === "order" && seated && !order) {
      setLocalOrders((orders) => [...orders, { table: seated.table, dish, drink, phase: "preparing", version: Date.now() }]);
    } else if (type === "clear") setLocalOrders((orders) => orders.filter((o) => o.table !== table));
    else if (type === "eat" && order?.phase === "served" && runtime.action !== "Eat") {
      localDiningAction(type, runtime, world);
    }
  }
  if (!context.inside && !incoming && !restaurant.inviteFrom) return null;
  const show = open || incoming || restaurant.inviteFrom === session.selfId && !!restaurant.inviteFrom;
  const seat = RESTAURANT_SEATS.find((s) => s.id === context.seat);
  const opposite = seated && RESTAURANT_SEATS.find((s) => s.table === seated.table && s.id !== seated.id);
  return <div className="restaurant-ui">
    <button type="button" className="hud-button restaurant-trigger" aria-expanded={show} onClick={() => setOpen(!open)}>Café Bellune</button>
    {show && <aside className="restaurant-panel" aria-label="Café Bellune dining">
      <div className="map-heading"><strong>Café Bellune</strong>
        {!incoming && <button type="button" aria-label="Close café menu" onClick={() => setOpen(false)}>×</button>}
      </div>
      {incoming ? <section>
        <p role="status">{partner} invited you to sit together.</p>
        <div className="restaurant-actions">
          <button disabled={busy} onClick={() => act("answer", { accept: true })}>Accept seat</button>
          <button onClick={() => act("answer", { accept: false })}>Decline</button>
        </div>
      </section> : restaurant.inviteFrom === session.selfId && restaurant.inviteFrom ? <section>
        <p>Waiting for your partner to sit.</p>
        <button onClick={() => act("cancel")}>Cancel invitation</button>
      </section> : !seated ? <section>
        <p>Choose a chair and settle in. Approach from the aisle if the table blocks your path.</p>
        {seat ? <button disabled={busy} onClick={() => act("sit", { seat: seat.id })}>Sit at {seat.table.replace("-", " ")}</button>
          : <p className="restaurant-muted">Walk closer to a table to sit.</p>}
        {order && <p role="status">{partner}’s table · {order.phase === "served" ? "Meal served" : "Preparing meal"}</p>}
      </section> : <section>
        <p className="restaurant-muted">Seated at {seated.table.replace("-", " ")}</p>
        <div className="restaurant-actions">
          {online && opposite && <button disabled={busy} onClick={() => act("invite", { seat: opposite.id })}>Invite partner</button>}
          <button disabled={busy} onClick={() => act("stand")}>Stand up</button>
        </div>
        <h3>Table menu</h3>
        {order ? <>
          <p role="status">{order.phase === "served" ? "Served" : "Preparing"} · {MENU.dishes.find((d) => d.id === order.dish)?.name} + {MENU.drinks.find((d) => d.id === order.drink)?.name}</p>
          <div className="restaurant-actions">
            {order.phase === "served" && <button disabled={busy} onClick={() => act("eat")}>Take a bite</button>}
            <button disabled={busy} onClick={() => act("clear")}>Clear table</button>
          </div>
        </> : <>
          <label>Dish<select value={dish} onChange={(e) => setDish(e.target.value)}>
            {MENU.dishes.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select></label>
          <p className="restaurant-muted">{MENU.dishes.find((d) => d.id === dish)?.description}</p>
          <label>Drink<select value={drink} onChange={(e) => setDrink(e.target.value)}>
            {MENU.drinks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select></label>
          <button disabled={busy} onClick={() => act("order", { dish, drink })}>Order for the table</button>
        </>}
      </section>}
      {message && <p role="status">{message}</p>}
    </aside>}
  </div>;
}
