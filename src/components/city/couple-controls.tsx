"use client";

import { useState } from "react";
import { PAIR_LABELS, PAIR_SPECS, type PairKind } from "@/lib/city/couple";
import { sendRoom, type SessionView } from "@/lib/networking/session";

export function CoupleControls({ session }: { session: SessionView }) {
  const [open, setOpen] = useState(false);
  const pair = session.pair;
  const busy = pair.phase !== "idle";
  const incoming = pair.phase === "pending" && pair.to === session.selfId;
  const partner = session.players.find((p) => p.id !== session.selfId)?.name ?? "your partner";
  const label = pair.kind ? PAIR_LABELS[pair.kind] : "";
  function request(kind: PairKind) { sendRoom("couple-request", kind); setOpen(false); }
  return <>
    {!busy && <button type="button" className="hud-button together-trigger" aria-expanded={open} onClick={() => setOpen(!open)}>Together</button>}
    {(busy || open) && <aside className="couple-panel" aria-label="Together interactions">
      <div className="map-heading"><strong>{busy ? label : "Together"}</strong>
        {!busy && <button type="button" aria-label="Close together menu" onClick={() => setOpen(false)}>×</button>}
      </div>
      {busy ? <>
        <p role="status">{incoming ? `${partner} invited you to ${label.toLowerCase()}.` :
          pair.phase === "pending" ? "Waiting for your partner." :
          pair.phase === "align" ? "Getting into position…" : pair.phase === "release" ? "Finishing…" : `${label} together`}</p>
        <div className="couple-buttons">
          {incoming ? <>
            <button type="button" className="hud-button" onClick={() => sendRoom("couple-answer", true)}>Accept</button>
            <button type="button" className="hud-button" onClick={() => sendRoom("couple-answer", false)}>Decline</button>
          </> : <button type="button" className="hud-button" onClick={() => sendRoom("couple-cancel")}>Cancel</button>}
        </div>
      </> : <>
        <p>Move close to your partner to invite them.</p>
        <div className="couple-buttons">
          {(Object.keys(PAIR_SPECS) as PairKind[]).map((kind) => <button key={kind} type="button" className="hud-button" disabled={session.status !== "connected"} onClick={() => request(kind)}>{PAIR_LABELS[kind]}</button>)}
        </div>
      </>}
    </aside>}
  </>;
}
