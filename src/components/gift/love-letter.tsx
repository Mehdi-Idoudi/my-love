"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LETTERS } from "./letters";
import { giftGameUrl } from "@/lib/networking/gift-room";
import { Ink, useHandwriting } from "./handwriting";
import styles from "./love-letter.module.css";

type Name = "Ioana" | "Mehdi";
type Stage = "envelope" | "opening" | "letter" | "reverse";

function Heart({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 32 30" fill="currentColor" aria-hidden="true">
    <path d="M16 28 3.7 15.7C-3.4 8.2 5.8-2.9 13.4 3.5L16 6l2.6-2.5C26.2-2.9 35.4 8.2 28.3 15.7Z" />
  </svg>;
}

function Sprig({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 180 230" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 221C48 160 60 95 153 14M28 196C40 141 27 106 17 79M57 148c40-23 77-28 112-26" />
      <path d="M41 171C17 158 13 142 15 128c20 8 31 23 26 43ZM51 147c-2-29 9-45 23-55 5 24-3 43-23 55ZM67 120c-25-9-34-26-34-42 24 5 36 20 34 42ZM85 95c1-25 13-40 28-48 3 21-7 38-28 48ZM110 69c-15-10-20-24-18-37 17 7 25 20 18 37ZM130 46c6-21 19-31 35-34-4 17-16 28-35 34Z" />
      <path d="M85 136c13-16 28-19 44-16-9 15-24 22-44 16ZM119 126c16-14 31-15 47-10-12 13-28 16-47 10ZM30 128C9 116 5 103 6 89c17 7 26 20 24 39Z" />
      <path d="M18 81c-5-10-3-20 3-27 9 10 10 19-3 27ZM154 14c-1-6 2-11 8-14 3 8 1 12-8 14Z" />
    </g>
  </svg>;
}

function Envelope({ initial, opening }: { initial: string; opening: boolean }) {
  return <svg className={`${styles.envelope} ${opening ? styles.opening : ""}`} viewBox="0 0 420 286" aria-hidden="true">
    <defs>
      <linearGradient id="env-back" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#e1a6ad" /><stop offset="1" stopColor="#a85e70" />
      </linearGradient>
      <linearGradient id="env-front" x1="0" y1="0" x2=".85" y2="1">
        <stop stopColor="#eebbc0" /><stop offset=".6" stopColor="#ce8894" /><stop offset="1" stopColor="#b96e7e" />
      </linearGradient>
      <linearGradient id="env-flap" x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor="#f1c1c4" /><stop offset="1" stopColor="#c17c8b" />
      </linearGradient>
      <radialGradient id="wax"><stop stopColor="#b95670" /><stop offset=".75" stopColor="#90384f" /><stop offset="1" stopColor="#682439" /></radialGradient>
    </defs>
    <rect x="8" y="24" width="404" height="250" rx="9" fill="url(#env-back)" />
    <g className={styles.paperPeek}>
      <rect x="30" y="30" width="360" height="216" rx="4" fill="#f9e7d4" />
      <rect x="42" y="42" width="336" height="192" rx="2" fill="none" stroke="#c49a7a" />
      <path d="M178 69h64" stroke="#c49a7a" />
    </g>
    <path d="M8 30 210 162 412 30v235q0 9-10 9H18q-10 0-10-9Z" fill="url(#env-front)" />
    <path d="m9 267 171-112q30-20 60 0l171 112q-2 7-11 7H20q-9 0-11-7Z" fill="url(#env-back)" />
    <path d="m14 264 169-109m223 109L237 155" stroke="#f2c1c3" strokeOpacity=".65" strokeWidth="1.5" />
    <g className={styles.flap}>
      <path d="M8 31q0-7 10-7h384q10 0 10 7L225 169q-15 11-30 0Z" fill="url(#env-flap)" stroke="#efb9bd" strokeWidth="1.5" />
      <path d="m26 36 170 122q14 10 28 0L394 36" fill="none" stroke="#f7d0c9" strokeOpacity=".75" strokeWidth="1.2" />
    </g>
    <g className={styles.seal}>
      <path d="M210 124c9-3 16 3 22 5 8 2 11 9 13 17 6 7 4 16-1 23-1 9-8 14-16 18-7 7-17 7-25 3-10 0-17-5-21-12-8-5-11-13-9-21-1-10 5-18 12-23 7-7 16-10 25-10Z" fill="url(#wax)" />
      <circle cx="210" cy="157" r="24" fill="none" stroke="#e394a4" strokeOpacity=".6" strokeWidth="1.4" />
      <text x="210" y="166" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="28" fill="#efb2bb">{initial}</text>
    </g>
  </svg>;
}

function Constellation() {
  return <svg className={styles.constellation} viewBox="0 0 300 155" aria-hidden="true">
    <path d="M150 128 61 66 77 30 111 24 150 58 189 24 223 30 239 66 150 128 103 76 150 58 197 76 150 128"
      fill="none" stroke="currentColor" strokeWidth="1.2" strokeOpacity=".75" />
    {[[150,128],[61,66],[77,30],[111,24],[150,58],[189,24],[223,30],[239,66],[103,76],[197,76]].map(([x,y], i) =>
      <circle key={i} cx={x} cy={y} r={i === 4 ? 4 : 2.8} fill="currentColor" />)}
  </svg>;
}

function Greeting({ recipient }: { recipient: Name }) {
  const title = `Hello, ${recipient}`;
  const subtitle = "Someone has left a letter just for you.";
  const { count } = useHandwriting(title + "\n" + subtitle, 32);
  return <div className={styles.greeting}>
    <div className={styles.eyebrow}><span /> A little gift for you <span /></div>
    <h1><Ink text="Hello, " count={count} cursor={false} /><em><Ink text={recipient} count={count - 7} /></em></h1>
    <p><Ink text={subtitle} count={count - title.length - 1} /></p>
  </div>;
}

function LetterPaper({ recipient, sender, reverse, revisited, onTurn }: {
  recipient: Name; sender: Name; reverse: boolean; revisited: boolean; onTurn: () => void;
}) {
  const letter = LETTERS[recipient];
  const pages = reverse ? [] : Array.from({ length: Math.ceil(letter.paragraphs.length / 2) }, (_, page) =>
    letter.paragraphs.slice(page * 2, page * 2 + 2));
  const [page, setPage] = useState(0);
  const current = pages[page] ?? [];
  const lines = reverse ? ["For our stars", letter.reverse, `Always, ${sender}`]
    : [letter.heading ?? `Dear ${recipient},`, ...letter.paragraphs,
      letter.closing ?? "With all my love,", letter.signature ?? `From ${sender}`];
  const { count, done, finish } = useHandwriting(lines.join("\n"), 58, revisited);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);
  function line(index: number) {
    const offset = lines.slice(0, index).reduce((n, s) => n + s.length + 1, 0);
    return <Ink text={lines[index] ?? ""} count={count - offset} />;
  }
  return <article className={styles.letter}>
    <div className={styles.letterTop}><span /> <Heart /> <span /></div>
    {!done && <button className={styles.skip} onClick={finish}>Show full letter</button>}
    <p className={styles.letterDate}>{reverse ? "A secret on the back" : `A letter from ${sender}`}</p>
    {reverse ? <>
      <h1 ref={heading} tabIndex={-1}>{line(0)}</h1>
      <Constellation />
      <p className={styles.reverseText}>{line(1)}</p>
      <p className={styles.signature}><strong>{line(2)}</strong></p>
    </> : <>
      {page === 0
        ? <h1 ref={heading} tabIndex={-1}>{line(0)}</h1>
        : <p className={styles.pageWhisper}>A little more, from my heart</p>}
      <div className={styles.letterBody}>{current.map((p, localIndex) => {
        const i = page * 2 + localIndex;
        return <p key={p}>{letter.emphasisIndex === i ? <strong>{line(i + 1)}</strong> : line(i + 1)}</p>;
      })}</div>
      {page === pages.length - 1 && <p className={styles.signature}>{line(letter.paragraphs.length + 1)}<br /><strong>{line(letter.paragraphs.length + 2)}</strong></p>}
    </>}
    <div className={styles.letterActions}>
      {reverse ? <>
        <button className={styles.turn} onClick={onTurn}>← Back to the letter</button>
        <Link className={styles.gameLink} href={giftGameUrl(recipient === "Ioana" ? "ioana" : "mehdi")}>Continue to our game <span aria-hidden="true">→</span></Link>
      </> : <>
        {page > 0 && <button className={styles.pageBack} onClick={() => setPage(page - 1)}>← Previous</button>}
        <span className={styles.pageCount} aria-label={`Page ${page + 1} of ${pages.length}`}>
          {Array.from({ length: pages.length }, (_, i) => <i key={i} className={i === page ? styles.currentPage : ""} />)}
          {page + 1} / {pages.length}
        </span>
        {page < pages.length - 1
          ? <button className={styles.pageNext} onClick={() => setPage(page + 1)}>Continue reading <span aria-hidden="true">→</span></button>
          : <button className={styles.pageNext} onClick={onTurn}>Turn the letter over <span aria-hidden="true">↗</span></button>}
        <Link className={styles.gameLink} href={giftGameUrl(recipient === "Ioana" ? "ioana" : "mehdi")}>Continue to our game <span aria-hidden="true">→</span></Link>
      </>}
    </div>
  </article>;
}

export function LoveLetter({ recipient, sender }: { recipient: Name; sender: Name }) {
  const [stage, setStage] = useState<Stage>("envelope");
  const [revisited, setRevisited] = useState(false);
  useEffect(() => {
    if (stage !== "opening") return;
    const timer = window.setTimeout(() => setStage("letter"), 1050);
    return () => window.clearTimeout(timer);
  }, [stage]);
  function open() {
    if (stage !== "envelope") return;
    setStage(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "letter" : "opening");
  }
  return <main className={`${styles.gift} ${stage === "letter" || stage === "reverse" ? styles.reading : ""}`}>
    <div className={styles.glow} aria-hidden="true" />
    <div className={styles.stars} aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => <i key={i} style={{
        left: `${(i * 37 + 7) % 100}%`, top: `${(i * 53 + 9) % 100}%`,
        animationDelay: `${-(i % 7)}s`, width: i % 4 === 0 ? 3 : 2, height: i % 4 === 0 ? 3 : 2,
      }} />)}
    </div>
    <div className={styles.motes} aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => <span key={i} style={{
        left: `${(i * 29 + 11) % 100}%`,
        top: `${(i * 41 + 17) % 100}%`,
        animationDelay: `${-(i % 8) * 0.8}s`,
        animationDuration: `${11 + i % 6}s`,
      }}>{i % 3 === 0 ? "♡" : "✧"}</span>)}
    </div>
    <Sprig className={styles.sprigTop} /><Sprig className={styles.sprigBottom} />
    {stage === "envelope" || stage === "opening" ? <div className={styles.arrival}>
      <Greeting recipient={recipient} />
      <button className={styles.envelopeButton} onClick={open} disabled={stage === "opening"} aria-label="Open your letter">
        <Envelope initial={sender[0]!} opening={stage === "opening"} />
        <span className={styles.openLabel}><Heart /> Open your letter</span>
      </button>
      <p className={styles.whisper}>Sealed with love</p>
    </div> : <LetterPaper key={stage} recipient={recipient} sender={sender} reverse={stage === "reverse"}
      revisited={stage === "letter" && revisited}
      onTurn={() => { if (stage === "reverse") { setRevisited(true); setStage("letter"); } else setStage("reverse"); }} />}
  </main>;
}
