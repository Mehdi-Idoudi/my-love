"use client";

import { useState } from "react";
import { DESTINATIONS, type LocationContext } from "@/lib/locations";
import { activityPlayer, COLORS, MOVIES } from "@/lib/locations/activity";
import { sendRoom, type SessionView } from "@/lib/networking/session";

export function LocationControls({ context, session }: { context: LocationContext; session: SessionView }) {
  const [open, setOpen] = useState(false);
  const a = session.activity, me = activityPlayer(a, session.selfId);
  const riding = (me?.slot ?? -1) >= 0;
  const here = DESTINATIONS.find((d) => d.id === context.id);
  if (!context.kiosk && !here && !riding) return null;
  const busy = session.status !== "connected" || session.pair.phase !== "idle";
  function send(type: string, value?: string) { sendRoom("destination", { type, value }); }
  return <div className="location-ui">
    <button className="hud-button" aria-expanded={open || riding} onClick={() => setOpen(!open)}>
      {here?.name ?? "Explore destinations"}
    </button>
    {(open || riding) && <aside className="restaurant-panel location-panel" aria-label="Date destinations">
      <div className="map-heading"><strong>{here?.name ?? "Travel desk"}</strong>
        {!riding && <button aria-label="Close destination menu" onClick={() => setOpen(false)}>×</button>}
      </div>
      <section>
        {!here ? <>
          <p>Choose a destination. Your partner can travel here separately.</p>
          {DESTINATIONS.map((d) => <button key={d.id} disabled={busy} onClick={() => { send("travel", d.id); setOpen(false); }}>
            {d.name}<small>{d.description}</small>
          </button>)}
        </> : <>
          {context.returnGate && !riding && <button disabled={busy} onClick={() => { send("travel", "square"); setOpen(false); }}>Return to the square</button>}
          {!context.returnGate && !riding && <p className="restaurant-muted">Return gate is beside the arrival path.</p>}
          {context.id === "park" && <>
            <p>Walk the garden, watch the ducks or sit on a bench.</p>
            {context.fountain && <button disabled={busy} onClick={() => send("fountain")}>{a.fountain ? "Turn fountain off" : "Turn fountain on"}</button>}
          </>}
          {context.id === "beach" && <p>Follow the promenade to the sunset benches. Use the nearby Sit prompt to watch together.</p>}
          {context.id === "cinema" && <>
            <p>Choose the same film as your partner to start the screening. Seats are beside the aisle.</p>
            {a.movie ? <>
              <p role="status">Now showing · {MOVIES.find((m) => m.id === a.movie)?.name}</p>
              <button disabled={busy} onClick={() => send("stop-movie")}>End screening</button>
            </> : MOVIES.map((m) => <button key={m.id} disabled={busy} aria-pressed={me?.vote === m.id} onClick={() => send("vote", m.id)}>
              {m.name}<small>{m.description}</small>
            </button>)}
            {!a.movie && me?.vote && <p role="status">Vote recorded. Waiting for a matching choice.</p>}
          </>}
          {context.id === "fair" && <>
            {riding ? <><p role="status">{a.wheelPhase === "boarding" ? "Boarding · the wheel starts shortly." : "Enjoy the ride."}</p>
              <button onClick={() => send("exit-wheel")}>Leave wheel</button></> : <>
              {context.wheel && <button disabled={busy || a.wheelPhase === "riding"} onClick={() => send("board")}>Board Ferris wheel</button>}
              {context.booth && <>
                <h3>Lantern memory game</h3>
                {a.gamePhase === "idle" || a.gamePhase === "done" ? <>
                  <p>Score · {me?.score ?? 0}</p>
                  <button disabled={busy} onClick={() => send("game-start")}>Start round</button>
                </> : a.gamePhase === "preview" ? <p role="status">Remember the sequence · {a.sequence.split("").map((n) => COLORS[Number(n)]).join(" → ")}</p> : <>
                  <p role="status">Repeat the sequence · {me?.progress ?? 0} / 5</p>
                  {COLORS.map((color, i) => <button key={color} disabled={busy || (me?.progress ?? 0) >= 5}
                    style={{ borderColor: ["#d7a55a", "#b96f70", "#729474", "#668da5"][i] }}
                    onClick={() => send("game-press", String(i))}>{color}</button>)}
                </>}
              </>}
              {!context.booth && !context.wheel && <p>Visit the lantern booth or the wheel’s boarding platform.</p>}
            </>}
          </>}
        </>}
      </section>
    </aside>}
  </div>;
}
