"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createLiveRoom, joinLiveRoom } from "@/lib/networking/session";
import { appearanceSnapshot, parseAppearances } from "@/lib/characters/preferences";
import { Icon } from "@/components/ui/icon";

export function RoomForm({ mode }: { mode: "create" | "join" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomName, setRoomName] = useState("Twilight Terrace");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!name.trim() || (mode === "create" && !roomName.trim())) {
      setError("Please complete the required fields.");
      return;
    }
    if (mode === "join" && !/^[A-F0-9]{6}$/.test(code)) {
      setError("Enter the six-character room code.");
      return;
    }
    setBusy(true);
    try {
      const looks = parseAppearances(appearanceSnapshot());
      if (mode === "create") {
        await createLiveRoom(roomName.trim(), name.trim(), looks.adrian);
      } else {
        await joinLiveRoom(code, name.trim(), looks.mira);
      }
      const { sessionSnapshot } = await import("@/lib/networking/session");
      router.push(`/rooms/${sessionSnapshot().code}/waiting`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect to the game server.");
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className="overline"><span className="fine-line" /> {mode === "create" ? "HOST A DATE" : "JOIN YOUR DATE"}</div>
      <h1>{mode === "create" ? "Create a private room." : "Join a private room."}</h1>
      <p className="flow-intro">{mode === "create" ? "Give your space a name and get a code to share with your partner." : "Enter the room code from your host to join their space."}</p>
      <form className="room-form" onSubmit={submit}>
        <label htmlFor="display-name">Your display name</label>
        <input id="display-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="How should you be called?" maxLength={24} required autoComplete="nickname" />
        {mode === "create" ? (
          <>
            <label htmlFor="room-name">Room name</label>
            <input id="room-name" value={roomName} onChange={(event) => setRoomName(event.target.value)} maxLength={40} required />
          </>
        ) : (
          <>
            <label htmlFor="room-code">Room code</label>
            <input id="room-code" className="code-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, "").slice(0, 6))} placeholder="A1B2C3" maxLength={6} required autoCapitalize="characters" autoComplete="off" aria-describedby="code-help" />
            <span className="field-help" id="code-help">Use the six-character code from the waiting room.</span>
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-gold form-submit" type="submit" disabled={busy}>{busy ? "Connecting…" : mode === "create" ? "Create room" : "Join room"} <Icon name="arrow" /></button>
      </form>
    </>
  );
}
