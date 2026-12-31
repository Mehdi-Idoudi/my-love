"use client";

import { useEffect, useRef, useState } from "react";
import { MUSIC_TRACKS } from "@/lib/networking/music";
import { sendRoom, type SessionView } from "@/lib/networking/session";
import styles from "./room-music.module.css";

export function RoomMusic({ session }: { session: SessionView }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [needsTap, setNeedsTap] = useState(false);
  const track = MUSIC_TRACKS[session.music.trackIndex] ?? MUSIC_TRACKS[0];

  useEffect(() => {
    const player = new Audio();
    player.preload = "auto";
    player.volume = 0.42;
    audio.current = player;
    return () => { player.pause(); player.src = ""; audio.current = null; };
  }, []);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    const path = "/music/" + encodeURIComponent(track.file);
    if (!player.src.endsWith(path)) {
      player.src = path;
      player.load();
    }
    const wanted = session.music.playing
      ? Math.max(0, session.music.position + (Date.now() - session.music.startedAt) / 1000)
      : session.music.position;
    const sync = () => {
      if (Number.isFinite(wanted) && Math.abs(player.currentTime - wanted) > 0.55) {
        try { player.currentTime = wanted; } catch { /* Wait for audio metadata. */ }
      }
      if (session.music.playing) {
        void player.play().then(() => setNeedsTap(false)).catch(() => setNeedsTap(true));
      } else {
        player.pause();
      }
    };
    if (player.readyState >= HTMLMediaElement.HAVE_METADATA) sync();
    else player.addEventListener("loadedmetadata", sync, { once: true });
    return () => player.removeEventListener("loadedmetadata", sync);
  }, [session.music.trackIndex, session.music.playing, session.music.position, session.music.startedAt, track.file]);

  function command(action: "toggle" | "next" | "previous" | "ended") {
    sendRoom("music", { action, expectedIndex: session.music.trackIndex });
  }

  async function enableAudio() {
    if (!audio.current) return;
    const wanted = session.music.playing
      ? Math.max(0, session.music.position + (Date.now() - session.music.startedAt) / 1000)
      : session.music.position;
    try {
      if (audio.current.readyState >= HTMLMediaElement.HAVE_METADATA) audio.current.currentTime = wanted;
      await audio.current.play();
      setNeedsTap(false);
    } catch {
      setNeedsTap(true);
    }
  }

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    const expectedIndex = session.music.trackIndex;
    const ended = () => sendRoom("music", { action: "ended", expectedIndex });
    player.addEventListener("ended", ended);
    return () => player.removeEventListener("ended", ended);
  }, [session.music.trackIndex]);

  return <aside className={styles.music} aria-label="Shared date music">
    <span className={styles.note} aria-hidden="true">♫</span>
    <span className={styles.track} title={track.title + " · " + track.artist}>
      <b>{track.title}</b><small>{track.artist}</small>
    </span>
    {needsTap
      ? <button type="button" className={styles.play} onClick={() => void enableAudio()}>Tap to hear</button>
      : <button type="button" className={styles.play} onClick={() => {
          if (session.music.playing) audio.current?.pause();
          else void enableAudio();
          command("toggle");
        }} aria-label={session.music.playing ? "Pause music for both players" : "Play music for both players"}>
          {session.music.playing ? "Ⅱ" : "▶"}
        </button>}
    <button type="button" className={styles.skip} onClick={() => command("previous")} aria-label="Previous song">‹</button>
    <button type="button" className={styles.skip} onClick={() => command("next")} aria-label="Next song">›</button>
  </aside>;
}
