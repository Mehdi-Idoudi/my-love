"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./letter-song.module.css";

const source = "/lettersong/" + encodeURIComponent("Love Story X Golden Brown 🌹🏰 (mashup by Sounder).mp4");

export function LetterSong() {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);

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
    const player = audio.current;
    if (!player) return;
    player.volume = 0.18;
    player.loop = true;
    const gesture = () => start();
    document.addEventListener("pointerdown", gesture, { once: true, passive: true });
    document.addEventListener("keydown", gesture, { once: true });
    start();
    return () => {
      document.removeEventListener("pointerdown", gesture);
      document.removeEventListener("keydown", gesture);
      player.pause();
      player.removeAttribute("src");
      player.load();
    };
  }, [start]);

  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (player.paused) start();
    else {
      player.pause();
      setPlaying(false);
    }
  }

  return <>
    <audio ref={audio} src={source} preload="auto" aria-hidden="true" />
    <button type="button" className={styles.control} onClick={toggle}
      aria-label={playing ? "Pause the letter song" : "Play the letter song"}>
      <span aria-hidden="true">{playing ? "♫" : "♪"}</span>
      {playing ? "Playing softly" : blocked ? "Tap to hear the song" : "Letter song"}
    </button>
  </>;
}
