"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CityExperience } from "@/components/city/city-experience";
import { enterGiftRoom, restoreRoom, serverSessionSnapshot, sessionSnapshot, subscribeSession } from "@/lib/networking/session";
import { GIFT_PLAYERS, type GiftPlayer } from "@/lib/networking/gift-room";
import { GiftWaiting } from "@/components/gift/gift-waiting";

export function OnlineGame({ code, giftPlayer }: { code: string; giftPlayer?: GiftPlayer }) {
  const session = useSyncExternalStore(subscribeSession, sessionSnapshot, serverSessionSnapshot);
  const [attempt, setAttempt] = useState(0);
  const [joined, setJoined] = useState(false);
  useEffect(() => {
    if (giftPlayer) void enterGiftRoom(giftPlayer).catch(() => { /* error is shown from session state */ });
    else void restoreRoom(code);
  }, [code, giftPlayer, attempt]);
  const self = session.code === code && session.players.find((p) => p.id === session.selfId && (!giftPlayer || p.name === GIFT_PLAYERS[giftPlayer].name));
  if (giftPlayer && (!self || !session.started || !joined)) {
    return <GiftWaiting player={giftPlayer} session={session}
      onJoin={() => {
        if (self && session.started && session.status === "connected") {
          setJoined(true);
          window.dispatchEvent(new Event("everafter:background-song-stop"));
        }
      }}
      onRetry={() => setAttempt((n) => n + 1)} />;
  }
  if (!self || !session.started) {
    return <main className="city-loader" role="status">
      <div className="loader-content">
        <div className="overline">PRIVATE DATE</div>
        <h1>{session.status === "connecting" || session.status === "idle" ? "Connecting." : "Room unavailable."}</h1>
        <p>{session.error || "Both players must be ready to enter the town."}</p>
        {giftPlayer ? <>
          <button className="button button-gold" onClick={() => setAttempt((n) => n + 1)}>Try again</button>{" "}
          <Link className="button button-ghost" href={giftPlayer === "ioana" ? "/" : "/mehdi"}>Back to the letter</Link>
        </> : <Link className="button button-gold" href={`/rooms/${code}/waiting`}>Return to waiting room</Link>}
      </div>
    </main>;
  }
  return <>
    <CityExperience key={session.selfId} roomCode={code} initialCharacter={self.character} giftPlayer={giftPlayer} />
    {session.status === "reconnecting" && <div className="connection-banner" role="status">Connection lost · Reconnecting…</div>}
    {session.status === "disconnected" && <div className="connection-banner" role="alert">{session.error} {giftPlayer
      ? <button onClick={() => setAttempt((n) => n + 1)}>Reconnect</button>
      : <Link href={`/rooms/${code}/waiting`}>Return to room</Link>}</div>}
  </>;
}
