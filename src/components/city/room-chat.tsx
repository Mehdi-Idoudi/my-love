"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CHAT_LIMIT, cleanChat } from "@/lib/networking/chat";
import { sendRoom, type SessionView } from "@/lib/networking/session";
import styles from "./room-chat.module.css";

export function RoomChat({ session }: { session: SessionView }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [seen, setSeen] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const latest = session.chat.at(-1)?.id ?? 0;
  const unread = Math.max(0, latest - seen);
  useEffect(() => {
    if (!open) return;
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [open, latest]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key !== "Enter" || event.ctrlKey || event.metaKey || event.altKey ||
        event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(event.target.tagName)) return;
      event.preventDefault();
      setOpen(true);
      setSeen(latest);
      requestAnimationFrame(() => input.current?.focus());
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [latest]);
  function toggle() {
    setSeen(latest);
    setOpen(!open);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = cleanChat(draft);
    if (!text || session.status !== "connected") return;
    sendRoom("chat", text);
    setDraft("");
    input.current?.focus();
  }
  return <section className={styles.chat} aria-label="Room chat">
    {open && <div className={styles.panel}>
      <header><strong>Love notes</strong><span>Room chat</span></header>
      <div className={styles.messages} ref={list} role="log" aria-live="polite">
        {session.chat.length === 0 && <p className={styles.empty}>Your conversation starts here.</p>}
        {session.chat.map((message) => <div className={styles.message} key={message.id}>
          <b>{message.name}</b><p>{message.text}</p>
        </div>)}
      </div>
      <form onSubmit={submit}>
        <input ref={input} aria-label="Message" placeholder="Write a message…" maxLength={CHAT_LIMIT}
          value={draft} onChange={(event) => setDraft(event.target.value)} />
        <button type="submit" disabled={!cleanChat(draft) || session.status !== "connected"}>Send</button>
      </form>
    </div>}
    <button type="button" className={styles.toggle} onClick={toggle} aria-expanded={open}>
      <span aria-hidden="true">✉</span> Chat {!open && unread > 0 && <small>{unread > 99 ? "99+" : unread}</small>}
    </button>
  </section>;
}
