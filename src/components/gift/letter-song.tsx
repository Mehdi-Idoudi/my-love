"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./letter-song.module.css";

const source = "/lettersong/" + encodeURIComponent("Love Story X Golden Brown 🌹🏰 (mashup by Sounder).mp4");
const STOP_EVENT = "everafter:background-song-stop";

export function LetterSong() {
  const pathname = usePathname();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [stoppedPath, setStoppedPath] = useState<string | null>(null);
  const allowedRoute = pathname === "/" || pathname === "/mehdi" || pathname === "/play/DA7E01";
  const active = allowedRoute && stoppedPath !== pathname;

  const start = useCallback(() => {
    const player = audio.current;
    if (!player) return;
    void player.play().then(() => {
      setPlaying(true);
      setBlocked(false);
    }).catch(() => {
      setPlaying(false);
      setBlocked(true);
    });
  }, []);

  useEffect(() => {
    const stopForGame = () => setStoppedPath(pathname);
    window.addEventListener(STOP_EVENT, stopForGame);
    return () => window.removeEventListener(STOP_EVENT, stopForGame);
  }, [pathname]);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    player.volume = 0.25;
    player.loop = true;
    if (!active) {
      player.pause();
      return;
    }
    const gesture = () => start();
    document.addEventListener("pointerdown", gesture, { once: true, passive: true });
    document.addEventListener("keydown", gesture, { once: true });
    start();
    return () => {
      document.removeEventListener("pointerdown", gesture);
      document.removeEventListener("keydown", gesture);
    };
  }, [active, start]);

  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (player.paused) start();
    else {
      player.pause();
      setPlaying(false);
    }
  }

  if (!allowedRoute || stoppedPath === pathname) return null;
  return <>
    <audio ref={audio} src={source} preload="auto" autoPlay aria-hidden="true" />
    <button type="button" className={styles.control} onClick={toggle}
      aria-label={playing ? "Pause the letter song" : "Play the letter song"}>
      <span aria-hidden="true">{playing ? "♫" : "♪"}</span>
      {playing ? "Playing softly" : blocked ? "Tap to hear the song" : "Letter song"}
    </button>
  </>;
}
