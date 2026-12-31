"use client";

import Link from "next/link";
import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import type { Texture } from "three";
import { beginHug, createOnlineRuntime, createRuntime, interact, playAction, recenterCamera, resetRuntime, setCameraSensitivity, setJoystick, setSprint, switchCharacter, type CityRuntime, type Interaction } from "@/lib/city/runtime";
import { leaveLiveRoom, sendRoom, serverSessionSnapshot, sessionSnapshot, subscribeSession } from "@/lib/networking/session";
import type { GiftPlayer } from "@/lib/networking/gift-room";
import { parseLook } from "@/lib/networking/appearance";
import { CoupleControls } from "./couple-controls";
import { RestaurantControls } from "./restaurant-controls";
import { LocationControls } from "./location-controls";
import { RoomChat } from "./room-chat";
import { RoomMusic } from "./room-music";
import type { ChatMessage } from "@/lib/networking/chat";
import { DESTINATIONS, type LocationContext } from "@/lib/locations";
import { EMPTY_RESTAURANT, type DiningContext, type RestaurantView } from "@/lib/city/restaurant";
import { joystickPosition } from "@/lib/city/input";
import type { CityWorld } from "@/lib/city/world";
import type { CharacterAssets } from "@/lib/characters/assets";
import { appearanceSnapshot, parseAppearances, serverAppearanceSnapshot, subscribeAppearances, updateAppearance } from "@/lib/characters/preferences";
import { CHARACTER_IDS, CHARACTER_NAMES, type Appearance, type CharacterAction, type CharacterId } from "@/lib/characters/types";

type SceneProps = {
  bubbles?: Partial<Record<CharacterId, ChatMessage>>;
  world: CityWorld;
  atlas: Texture;
  characters: CharacterAssets;
  appearances: Record<CharacterId, Appearance>;
  runtime: CityRuntime;
  marker: React.RefObject<SVGGElement | null>;
  partnerMarker: React.RefObject<SVGGElement | null>;
  onStats: (text: string) => void;
  onReady: () => void;
  onError: () => void;
  onInteraction: (value: Interaction | null) => void;
  online?: boolean;
  onPhoto?: (blob: Blob) => void;
  restaurant: RestaurantView;
  onDiningContext: (context: DiningContext) => void;
  onLocationContext: (context: LocationContext) => void;
};

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Joystick({ runtime }: { runtime: CityRuntime }) {
  const knob = useRef<HTMLSpanElement>(null);
  const active = useRef<number | null>(null);
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (active.current !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const { x, y } = joystickPosition(event.clientX, event.clientY, rect);
    setJoystick(runtime, x, y);
    if (knob.current) knob.current.style.transform = `translate(${x * rect.width * 0.3}px, ${y * rect.height * 0.3}px)`;
  }
  function end(event: ReactPointerEvent<HTMLDivElement>) {
    if (active.current !== event.pointerId) return;
    active.current = null;
    setJoystick(runtime, 0, 0);
    if (knob.current) knob.current.style.transform = "";
  }
  return (
    <div className="city-joystick" aria-label="Touch movement joystick"
      onPointerDown={(event) => { if (active.current !== null) return; active.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); move(event); }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <span ref={knob} className="joystick-knob" />
    </div>
  );
}

function CityMap({ world, marker, partnerMarker, location }: { world: CityWorld; marker: React.RefObject<SVGGElement | null>; partnerMarker: React.RefObject<SVGGElement | null>; location: LocationContext["id"] }) {
  const d = DESTINATIONS.find((item) => item.id === location);
  if (d) return <svg className="city-map" viewBox="0 0 120 144" role="img" aria-label={d.name + " map"}>
    <rect width="120" height="144" fill="#899078" />
    {d.colliders.map((c, i) => <rect key={i} x={(c.x - d.x - c.halfX + 18) * 120 / 36}
      y={(c.z - d.z - c.halfZ + 16) * 144 / 32} width={c.halfX * 240 / 36} height={c.halfZ * 288 / 32}
      fill="#796b57" stroke="#c7b594" strokeWidth=".5" />)}
    <g ref={marker}><circle r="4.2" fill="#1c2824" stroke="#f5d9a3" strokeWidth=".8" /><path d="M0 -3 2.6 2.4 0 1.3 -2.6 2.4Z" fill="#f5d9a3" /></g>
    <g ref={partnerMarker} data-testid="partner-map-marker" visibility="hidden"><circle r="3" fill="#a5d5d0" /></g>
  </svg>;
  return (
    <svg className="city-map" viewBox="0 0 120 144" role="img" aria-label="Town map with your position">
      <rect width="120" height="144" fill="#414b47" />
      <rect x="36" y="42" width="48" height="60" rx="1" fill="#b8ad94" />
      {world.colliders.filter((c) => c.halfX > 3 || c.halfZ > 3).map((c, index) => (
        <rect key={index} x={(c.x - c.halfX + 30) * 2} y={(c.z - c.halfZ + 36) * 2}
          width={c.halfX * 4} height={c.halfZ * 4} rx="0.7" fill="#86745f" stroke="#d0b991" strokeWidth=".5" />
      ))}
      <circle cx="60" cy="68" r="5.3" fill="#729b97" />
      <g ref={marker} transform="translate(60 108)"><circle r="4.2" fill="#1c2824" stroke="#f5d9a3" strokeWidth=".8" /><path d="M0 -3 2.6 2.4 0 1.3 -2.6 2.4Z" fill="#f5d9a3" /></g>
      <g ref={partnerMarker} data-testid="partner-map-marker" visibility="hidden"><circle r="3" fill="#a5d5d0" stroke="#26352c" strokeWidth=".8" /></g>
    </svg>
  );
}

function CharacterPanel({ runtime, world, active, appearances, onSwitch, onClose, sprint, onSprint, online }: {
  runtime: CityRuntime; world: CityWorld; active: CharacterId; appearances: Record<CharacterId, Appearance>;
  onSwitch: (id: CharacterId) => void; onClose: () => void; sprint: boolean; onSprint: (value: boolean) => void;
  online?: boolean;
}) {
  const [notice, setNotice] = useState("");
  const appearance = appearances[active];
  function action(name: Exclude<CharacterAction, "Hug"> | null) {
    if (online) sendRoom("action", name);
    else playAction(runtime, name);
    setNotice(name ? `${CHARACTER_NAMES[active]} · ${name}` : "Returned to idle.");
  }
  function hug() {
    if (online) { sendRoom("couple-request", "hug"); setNotice("Request sent."); return; }
    const error = beginHug(runtime, world);
    setNotice(error || "Preparing a shared hug.");
  }
  return (
    <aside className="character-panel">
      <div className="map-heading"><strong>Characters</strong><button type="button" onClick={onClose} aria-label="Close characters">×</button></div>
      <div className="panel-label">{online ? "YOUR CHARACTER" : "LOCAL CONTROL"}</div>
      <div className="character-tabs">
        {CHARACTER_IDS.filter((id) => !online || id === active).map((id) => <button key={id} type="button" className={active === id ? "selected" : ""} aria-pressed={active === id} onClick={() => { onSwitch(id); setNotice(""); }}>{CHARACTER_NAMES[id]}</button>)}
      </div>
      <div className="panel-label">ANIMATIONS</div>
      <div className="action-grid">
        {(["Wave", "Sit", "Dance", "TurnLeft", "TurnRight"] as const).map((name) => (
          <button key={name} type="button" onClick={() => action(name)}>{name === "TurnLeft" ? "Turn left" : name === "TurnRight" ? "Turn right" : name}</button>
        ))}
        <button type="button" onClick={hug}>Hug</button>
        <button type="button" onClick={() => action(null)}>Idle / stop</button>
        <button type="button" aria-pressed={sprint} onClick={() => onSprint(!sprint)}>{sprint ? "Run on" : "Run off"}</button>
      </div>
      <div className="panel-label">APPEARANCE · {CHARACTER_NAMES[active].toUpperCase()}</div>
      <div className="appearance-fields">
        <label>Hair style<select value={appearance.hair} onChange={(e) => updateAppearance(active, { hair: e.target.value as Appearance["hair"] })}>
          <option>Crop</option><option>Sweep</option><option>Long</option>
        </select></label>
        <label>Clothing<select value={appearance.outfit} onChange={(e) => updateAppearance(active, { outfit: e.target.value as Appearance["outfit"] })}>
          <option>Coat</option><option>Jacket</option>
        </select></label>
        {([["hairColor", "Hair"], ["outfitColor", "Clothing"], ["accentColor", "Accent"], ["skinColor", "Skin"]] as const).map(([key, label]) => (
          <label className="color-field" key={key}>{label}<input type="color" value={appearance[key]} onChange={(e) => updateAppearance(active, { [key]: e.target.value })} /></label>
        ))}
      </div>
      {notice && <p className="character-notice" role="status">{notice}</p>}
    </aside>
  );
}

export function CityExperience({ roomCode, initialCharacter = "adrian", giftPlayer }: { roomCode?: string; initialCharacter?: CharacterId; giftPlayer?: GiftPlayer }) {
  const online = !!roomCode;
  const [runtime] = useState(() => online ? createOnlineRuntime(initialCharacter) : createRuntime());
  const session = useSyncExternalStore(subscribeSession, sessionSnapshot, serverSessionSnapshot);
  const bubbles = useMemo(() => {
    const result: Partial<Record<CharacterId, ChatMessage>> = {};
    if (online) for (const message of session.chat) {
      const player = session.players.find((p) => p.id === message.playerId && p.connected);
      if (player) result[player.character] = message;
    }
    return result;
  }, [online, session.chat, session.players]);
  const marker = useRef<SVGGElement>(null);
  const partnerMarker = useRef<SVGGElement>(null);
  const [stats, setStats] = useState("Measuring rendering…");
  const [scene, setScene] = useState<{ Component: ComponentType<SceneProps>; world: CityWorld; atlas: Texture; characters: CharacterAssets } | null>(null);
  const snapshot = useSyncExternalStore(subscribeAppearances, appearanceSnapshot, serverAppearanceSnapshot);
  const appearances = useMemo(() => {
    const looks = { ...parseAppearances(snapshot) };
    if (online) for (const player of session.players) {
      if (player.id === session.selfId) continue;
      try { looks[player.character] = parseLook(JSON.parse(player.appearance), player.character); } catch { /* use default */ }
    }
    return looks;
  }, [snapshot, online, session.players, session.selfId]);
  const [active, setActive] = useState<CharacterId>(initialCharacter);
  const [sprint, setSprintState] = useState(false);
  const [charactersOpen, setCharactersOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Preparing the town");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [interaction, setInteraction] = useState<Interaction | null>(null);
  const [dining, setDining] = useState<DiningContext>({ inside: false, table: "", seat: "", seated: "" });
  const [location, setLocation] = useState<LocationContext>({ id: "", kiosk: false, returnGate: false, fountain: false, booth: false, wheel: false });
  const [localOrders, setLocalOrders] = useState<RestaurantView["orders"]>([]);
  const restaurant = useMemo(() => online ? session.restaurant : { ...EMPTY_RESTAURANT, orders: localOrders }, [online, session.restaurant, localOrders]);
  const [notice, setNotice] = useState("");
  const [sensitivity, setSensitivity] = useState(1);
  const [photo, setPhoto] = useState<string | null>(null);
  const onPhoto = useCallback((blob: Blob) => setPhoto(URL.createObjectURL(blob)), []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  const world = scene?.world;
  const onInteract = useCallback(() => {
    if (online) sendRoom("interact");
    else if (world) setNotice(interact(runtime, world));
  }, [runtime, world, online]);
  useEffect(() => {
    if (online && session.status === "connected") sendRoom("appearance", parseAppearances(snapshot)[initialCharacter]);
  }, [online, session.status, snapshot, initialCharacter]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const onReady = useCallback(() => { setProgress(100); setReady(true); }, []);
  const onError = useCallback(() => { setReady(false); setFailed(true); }, []);
  const onStats = useCallback((text: string) => { if (helpOpen) setStats(text); }, [helpOpen]);

  useEffect(() => {
    let cancelled = false;
    let atlas: Texture | undefined;
    let releaseCharacters: (() => void) | undefined;
    const controller = new AbortController();
    async function load() {
      try {
        const { createCityWorld } = await import("@/lib/city/world");
        if (cancelled) return;
        setProgress(25);
        const world = createCityWorld();
        setProgress(50);
        setMessage("Building streets and storefronts");
        const { loadCityAtlas } = await import("@/lib/city/model");
        if (cancelled) return;
        setMessage("Loading the storefront atlas");
        atlas = await loadCityAtlas((fraction) => { if (!cancelled) setProgress(50 + Math.round(fraction * 30)); }, controller.signal);
        if (cancelled) { atlas.dispose(); return; }
        const { loadCharacterAssets, disposeCharacterAssets } = await import("@/lib/characters/assets");
        if (cancelled) return;
        setMessage("Loading the characters");
        const characters = await loadCharacterAssets((fraction) => { if (!cancelled) setProgress(80 + Math.round(fraction * 12)); }, controller.signal);
        if (cancelled) { disposeCharacterAssets(characters); return; }
        releaseCharacters = () => disposeCharacterAssets(characters);
        const { CityScene } = await import("./city-scene");
        if (cancelled) return;
        setProgress(95);
        setMessage("Preparing the light and materials");
        setScene({ Component: CityScene, world, atlas, characters });
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    void load();
    return () => { cancelled = true; controller.abort(); atlas?.dispose(); releaseCharacters?.(); };
  }, []);

  useEffect(() => {
    if (!scene || ready || failed) return;
    const timer = window.setTimeout(onError, 30000);
    return () => window.clearTimeout(timer);
  }, [scene, ready, failed, onError]);

  useEffect(() => {
    if (!ready) return;
    const movementKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
    function down(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
      if (event.code === "KeyE") { if (!event.repeat) onInteract(); return; }
      if (!movementKeys.has(event.code)) return;
      event.preventDefault();
      runtime.keys.add(event.code);
    }
    function up(event: KeyboardEvent) { runtime.keys.delete(event.code); }
    function clear() { runtime.keys.clear(); setJoystick(runtime, 0, 0); }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      clear();
    };
  }, [ready, runtime, onInteract]);

  return (
    <main className="city-experience">
      <div className="city-canvas">
        {scene && !failed && <SceneBoundary onError={onError}><scene.Component world={scene.world} atlas={scene.atlas} characters={scene.characters} appearances={appearances} runtime={runtime} marker={marker} partnerMarker={partnerMarker} onStats={onStats} onReady={onReady} onError={onError} onInteraction={setInteraction} online={online} bubbles={bubbles} onPhoto={onPhoto} restaurant={restaurant} onDiningContext={setDining} onLocationContext={setLocation} /></SceneBoundary>}
      </div>
      {!ready && (
        <div className="city-loader" role="status" aria-live="polite">
          <div className="loader-content">
            <div className="loading-orbit"><Icon name="sparkle" /></div>
            <div className="overline">BELLUNE · OLD TOWN</div>
            <h1>{failed ? "Town unavailable." : "Opening the town."}</h1>
            <p>{failed ? "The 3D scene could not start. Try a browser with WebGL support." : message}</p>
            {failed ? <div className="flow-actions"><button type="button" className="button button-gold" onClick={() => window.location.reload()}>Try again</button><Link href="/" className="button button-ghost"><Icon name="back" /> Return home</Link></div> : (
              <>
                <div className="city-progress" role="progressbar" aria-label="Loading city" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: progress + "%" }} /></div>
                <span className="load-percent">{progress}%</span>
              </>
            )}
          </div>
        </div>
      )}
      {ready && (
        <div className="city-hud">
          <div className="city-topbar">
            <div className="city-location"><span className="location-mark"><Icon name="sun" /></span><span><small>EVERAFTER · {online ? "PRIVATE ROOM" : "CITY PREVIEW"}</small><strong>{DESTINATIONS.find((d) => d.id === location.id)?.name ?? "Bellune Old Town"}</strong></span></div>
            <div className="city-top-actions">
              <button type="button" className="hud-button" aria-expanded={mapOpen} onClick={() => setMapOpen(!mapOpen)}>Map</button>
              <Link href={giftPlayer ? (giftPlayer === "ioana" ? "/" : "/mehdi") : roomCode ? `/rooms/${roomCode}/waiting` : "/"}
                onClick={() => { if (giftPlayer) void leaveLiveRoom(); }} className="hud-button">Exit</Link>
            </div>
          </div>
          {mapOpen && scene && <aside className="map-panel"><div className="map-heading"><strong>Location map</strong><button type="button" onClick={() => setMapOpen(false)} aria-label="Close map">×</button></div><CityMap world={scene.world} marker={marker} partnerMarker={partnerMarker} location={location.id} /></aside>}
          <Joystick runtime={runtime} />
          {online && <RoomChat session={session} />}
          {online && <RoomMusic session={session} />}
          {scene && <RestaurantControls context={dining} session={session} online={online} runtime={runtime} world={scene.world} localOrders={localOrders} setLocalOrders={setLocalOrders} />}
          {online && <LocationControls context={location} session={session} />}
          <div className="interaction-controls">
            {interaction && <button type="button" className="hud-button interact-button" onClick={onInteract}><kbd>E</kbd> {interaction.label}</button>}
            <button type="button" className="hud-button touch-run" aria-pressed={sprint} onClick={() => { setSprint(runtime, !sprint); setSprintState(!sprint); }}>{sprint ? "Run on" : "Run"}</button>
          </div>
          {(notice || online && session.error) && <div className="interaction-notice" role="status">{online && session.error ? session.error : notice}</div>}
          {photo && <div className="photo-result" role="status">
            <span>Selfie captured</span>
            <a className="hud-button" href={photo} download="everafter-selfie.png">Save photo</a>
            <button type="button" className="hud-button" onClick={() => setPhoto(null)} aria-label="Dismiss selfie">×</button>
          </div>}
          <div className="city-bottom">
            <div className="control-hint"><span className="desktop-hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move <span className="hint-divider" /> Shift run · E interact</span><span className="touch-hint">Joystick to move · Drag to look</span></div>
            <div className="city-top-actions">
              {online && <CoupleControls session={session} />}
              <button type="button" className="hud-button" aria-expanded={charactersOpen} onClick={() => { setCharactersOpen(!charactersOpen); setHelpOpen(false); }}>Characters</button>
              <button type="button" className="hud-button" aria-expanded={helpOpen} onClick={() => { setHelpOpen(!helpOpen); setCharactersOpen(false); }}>Controls</button>
            </div>
          </div>
          {charactersOpen && scene && <CharacterPanel runtime={runtime} world={scene.world} active={active} appearances={appearances} sprint={sprint} online={online}
            onClose={() => setCharactersOpen(false)}
            onSwitch={(id) => { if (id === active) return; switchCharacter(runtime, id); setActive(id); setSprintState(false); }}
            onSprint={(value) => { setSprint(runtime, value); setSprintState(value); }} />}
          {helpOpen && (
            <aside className="help-panel">
              <div className="map-heading"><strong>Explore the town</strong><button type="button" aria-label="Close controls" onClick={() => setHelpOpen(false)}>×</button></div>
              <p>Move with WASD or arrow keys. Hold Shift to run. Press E to interact with a nearby bench or partner. Drag to look and use the wheel to zoom.</p>
              <p>On touch screens, use the left joystick, the right interaction button and the run toggle. Drag the scene to look around.</p>
              <label className="camera-setting">Camera sensitivity · {sensitivity.toFixed(1)}×
                <input type="range" min="0.5" max="2" step="0.1" value={sensitivity} onChange={(event) => { const value = Number(event.target.value); setCameraSensitivity(runtime, value); setSensitivity(value); }} />
              </label>
              <p>{stats}</p>
              <div className="help-actions">
                <button type="button" className="hud-button" onClick={() => recenterCamera(runtime)}>Recenter camera</button>
                {!online && <button type="button" className="hud-button" onClick={() => { resetRuntime(runtime); setSprintState(false); setHelpOpen(false); }}>Reset positions</button>}
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
