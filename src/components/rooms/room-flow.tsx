"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";
import { leaveLiveRoom, restoreRoom, sendRoom, serverSessionSnapshot, sessionSnapshot, subscribeSession } from "@/lib/networking/session";

type Stage = "waiting" | "loading" | "entry";

export function RoomFlow({ code, stage }: { code: string; stage: Stage }) {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeSession, sessionSnapshot, serverSessionSnapshot);
  const [notice, setNotice] = useState("");
  useEffect(() => { void restoreRoom(code); }, [code]);
  const member = session.code === code && session.players.find((p) => p.id === session.selfId);
  const started = session.code === code && session.started;
  useEffect(() => {
    if (stage !== "loading" || !started) return;
    const timer = window.setTimeout(() => router.replace(`/rooms/${code}/entry`), 1000);
    return () => window.clearTimeout(timer);
  }, [stage, started, router, code]);

  async function copyCode() {
    try { await navigator.clipboard.writeText(code); setNotice("Room code copied."); }
    catch { setNotice(`Room code: ${code}`); }
  }
  async function leave() { await leaveLiveRoom(); router.push("/"); }

  if (!member) {
    if (session.status === "idle" || session.status === "connecting" || session.status === "connected" && session.code === code) {
      return <div className="inline-loading" role="status">Opening room…</div>;
    }
    return <>
      <div className="overline">ROOM UNAVAILABLE</div><h1>Room not available.</h1>
      <p className="flow-intro">{session.error || "Join using the room code."}</p>
      <Link href="/rooms/join" className="button button-gold">Join a room <Icon name="arrow" /></Link>
    </>;
  }
  if (stage === "loading") return <div className="loading-screen" role="status">
    <div className="loading-orbit"><Icon name="sparkle" /></div><div className="overline">PREPARING YOUR SPACE</div>
    <h1>{started ? "Setting the scene." : "Room needs attention."}</h1>
    {started ? <div className="progress-track"><span /></div> : <Link href={`/rooms/${code}/waiting`}>Back to waiting room</Link>}
  </div>;
  if (stage === "entry") return <>
    <div className="overline">GAME ENTRY</div><h1>Your space awaits.</h1>
    <p className="flow-intro">Explore Bellune Old Town together in real time.</p>
    <div className="entry-summary"><span className="entry-icon"><Icon name="door" /></span><div><span className="card-index">ROOM {code}</span><strong>{session.name}</strong></div></div>
    <div className="flow-actions">
      {started && <Link href={`/play/${code}`} className="button button-gold">Explore city <Icon name="arrow" /></Link>}
      <Link href={`/rooms/${code}/waiting`} className="button button-ghost"><Icon name="back" /> Waiting room</Link>
    </div>
  </>;
  return <>
    <div className="overline">PRIVATE ROOM</div><h1>Waiting room.</h1>
    <p className="flow-intro">{session.name} · Share your code and get ready together.</p>
    <div className="room-code-box"><div><span className="card-index">ROOM CODE</span><strong>{code}</strong></div>
      <button type="button" className="icon-button" onClick={copyCode} aria-label="Copy room code"><Icon name="copy" /></button>
    </div>
    <div className="participants">
      {[0, 1].map((index) => {
        const person = session.players[index];
        return <div className="participant" key={index}>
          <span className="avatar">{person ? person.name.charAt(0).toUpperCase() : <Icon name="users" />}</span>
          <span className="participant-name"><strong>{person?.name ?? "Waiting for partner"}</strong><small>{person?.character ?? "Open slot"}{person?.id === session.selfId ? " · You" : ""}</small></span>
          <span className={`presence ${person?.ready ? "is-ready" : ""}`}>{person ? !person.connected ? "Reconnecting" : person.ready ? "Ready" : "Not ready" : "Open"}</span>
        </div>;
      })}
    </div>
    {(notice || session.error) && <p className="notice" role="status">{notice || session.error}</p>}
    <div className="flow-actions">
      {!started && <button type="button" className="button button-gold" disabled={session.status !== "connected"} onClick={() => sendRoom("ready", !member.ready)}>{member.ready ? "Mark not ready" : "I'm ready"} <Icon name="check" /></button>}
      <Link href={`/rooms/${code}/loading`} className={`button button-ghost ${started ? "" : "disabled-link"}`} aria-disabled={!started} tabIndex={started ? undefined : -1} onClick={(event) => { if (!started) event.preventDefault(); }}>Continue <Icon name="arrow" /></Link>
    </div>
    <button type="button" className="text-button muted-button" onClick={() => void leave()}>Leave room</button>
  </>;
}
