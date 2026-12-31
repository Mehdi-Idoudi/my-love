"use client";

import Link from "next/link";
import { GIFT_PLAYERS, GIFT_ROOM_CODE, type GiftPlayer } from "@/lib/networking/gift-room";
import { leaveLiveRoom, type SessionView } from "@/lib/networking/session";
import styles from "./gift-waiting.module.css";
import { LetterSong } from "./letter-song";

export function GiftWaiting({ player, session, onJoin, onRetry }: {
  player: GiftPlayer; session: SessionView; onJoin: () => void; onRetry: () => void;
}) {
  const both = session.code === GIFT_ROOM_CODE && session.started && session.status === "connected";
  const solo = player === "mehdi" && both && session.players.filter((p) => p.connected).length === 1;
  const other = player === "ioana" ? "mehdi" : "ioana";
  return <main className={styles.page}>
    <LetterSong />
    <div className={styles.stars} aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, top: `${(i * 47 + 3) % 100}%`, animationDelay: `${-i % 6}s` }} />)}
    </div>
    <div className={styles.card}>
      <div className={styles.orbit} aria-hidden="true"><span>♥</span></div>
      <p className={styles.eyebrow}>Our private date</p>
      <h1>{solo ? "Your world is ready" : both ? "Together at last" : "Waiting for your love"}</h1>
      <p className={styles.intro}>{solo ? "Explore for a while. Ioana can join you whenever she arrives." : both ? "The two of you are here. Your little world is ready." : "Your world will open when your partner arrives."}</p>
      <div className={styles.people} aria-label="Partner connection status">
        {([player, other] as GiftPlayer[]).map((key) => {
          const name = GIFT_PLAYERS[key].name;
          const person = session.code === GIFT_ROOM_CODE && session.players.find((p) => p.name === name);
          const ready = !!person && person.connected && person.ready;
          return <div className={styles.person} key={key}>
            <span className={styles.avatar}>{name[0]}</span>
            <span className={styles.personText}><strong>{name}</strong><small>{key === player ? "You" : "Your partner"}</small></span>
            <span className={`${styles.status} ${ready ? styles.ready : ""}`}><i />{ready ? "Ready" : person ? "Reconnecting" : "Waiting"}</span>
          </div>;
        })}
      </div>
      <p className={styles.update} role="status" aria-live="polite">
        {solo ? "Your seat is open for Ioana." : both ? "Both hearts are connected." : session.status === "disconnected" ? session.error || "Connection unavailable." :
          session.status === "connecting" || session.status === "idle" ? "Connecting you to your date…" : "We’ll let you know when you’re both ready."}
      </p>
      <button className={styles.join} disabled={!both} onClick={onJoin}>Join our world <span aria-hidden="true">→</span></button>
      {session.status === "disconnected" && <button className={styles.retry} onClick={onRetry}>Try connecting again</button>}
      <Link className={styles.back} href={player === "ioana" ? "/" : "/mehdi"} onClick={() => void leaveLiveRoom()}>← Back to the letter</Link>
    </div>
  </main>;
}
