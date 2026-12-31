"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import styles from "./love-letter.module.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const motionSnapshot = () => window.matchMedia(motionQuery).matches;
const serverMotionSnapshot = () => false;

/** A steady writing pace with a small pause at punctuation. */
export function useHandwriting(text: string, charsPerSecond = 44, instant = false) {
  const reduced = useSyncExternalStore(subscribeMotion, motionSnapshot, serverMotionSnapshot);
  const [count, setCount] = useState(0);
  const finished = useRef(false);
  const times = useMemo(() => {
    const marks = [0];
    let time = 160;
    for (const char of text) {
      time += 1000 / charsPerSecond + (/[.!?]/.test(char) ? 120 : /[,;:]/.test(char) ? 55 : char === "\n" ? 90 : 0);
      marks.push(time);
    }
    return marks;
  }, [text, charsPerSecond]);
  useEffect(() => {
    if (reduced || instant) return;
    let frame = 0, previous = 0, elapsed = 0, written = 0;
    function tick(now: number) {
      if (finished.current) return;
      if (previous) elapsed += Math.min(100, now - previous);
      previous = now;
      const before = written;
      while (written < text.length && elapsed >= (times[written + 1] ?? Infinity)) written++;
      if (written !== before) setCount(written);
      if (written < text.length) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, times, reduced, instant]);
  const visible = reduced || instant ? text.length : count;
  return { count: visible, done: visible >= text.length, finish: () => { finished.current = true; setCount(text.length); } };
}

/** Hidden suffix preserves line breaks while the ink appears. */
export function Ink({ text, count, cursor = true }: { text: string; count: number; cursor?: boolean }) {
  const n = Math.max(0, Math.min(text.length, count));
  return <>
    <span aria-hidden="true">
      <span className={cursor && n < text.length && n > 0 ? styles.inkCursor : undefined}>{text.slice(0, n)}</span>
      <span className={styles.unwritten}>{text.slice(n)}</span>
    </span>
    <span className={styles.srOnly}>{text}</span>
  </>;
}
