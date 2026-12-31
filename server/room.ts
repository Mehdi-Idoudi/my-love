import { randomBytes } from "node:crypto";
import { Room, type Client } from "colyseus";
import { createCityWorld } from "../src/lib/city/world";
import { createRuntime, interact, nearbyInteraction, playAction, stepRuntime, type ActorState, type CityRuntime } from "../src/lib/city/runtime";
import { isPairKind, type PairKind } from "../src/lib/city/couple";
import { ACTIONS, TICK_SECONDS, type MoveInput } from "../src/lib/networking/contracts";
import { parseLook } from "../src/lib/networking/appearance";
import { ActivityPlayerState, ActivityState, ChatState, DateState, MealState, MusicState, PairState, PlayerState, RestaurantState } from "./state";
import { CHAT_HISTORY, cleanChat } from "../src/lib/networking/chat";
import { MUSIC_TRACKS } from "../src/lib/networking/music";
import { CoupleMachine } from "./couple-machine";
import { RestaurantMachine } from "./restaurant-machine";
import { DestinationMachine } from "./destination-machine";
import { GIFT_PLAYERS, GIFT_ROOM_CODE, isGiftPlayer } from "../src/lib/networking/gift-room";

const world = createCityWorld();
const codes = new Set<string>();
type Simulation = { runtime: CityRuntime; input: MoveInput; received: number };
const idle = (seq = 0): MoveInput => ({ seq, x: 0, z: 0, run: false });

function copyActor(to: ActorState, from: ActorState) {
  to.x = from.x; to.z = from.z; to.y = from.y; to.heading = from.heading;
  to.action = from.action; to.actionTime = from.actionTime; to.locomotion = from.locomotion; to.seated = from.seated;
}

export class DateRoom extends Room<{ state: DateState }> {
  maxClients = 2;
  private simulations = new Map<string, Simulation>();
  private couple = new CoupleMachine();
  private restaurant = new RestaurantMachine();
  private destinations = new DestinationMachine();
  private giftRoom = false;
  private chatSequence = 0;
  private lastChat = new Map<string, number>();

  // A token may resume a dropped seat, but cannot replace a live connection.
  override checkReconnectionToken(token: string): string {
    if (this.clients.some((client) => client.reconnectionToken === token)) return "";
    return super.checkReconnectionToken(token);
  }

  async onCreate(options: { name?: unknown; giftRoom?: unknown }) {
    let code: string;
    this.giftRoom = options?.giftRoom === true;
    if (this.giftRoom) {
      if (codes.has(GIFT_ROOM_CODE)) throw new Error("The shared date room already exists.");
      code = GIFT_ROOM_CODE;
      this.autoDispose = false;
    } else {
      do { code = randomBytes(3).toString("hex").toUpperCase(); } while (codes.has(code));
    }
    codes.add(code);
    this.roomId = code;
    this.setState(new DateState());
    this.state.pair = new PairState();
    this.state.restaurant = new RestaurantState();
    this.state.activity = new ActivityState();
    this.state.music = new MusicState();
    this.state.name = this.giftRoom ? "Our date" : typeof options?.name === "string" && options.name.trim() ? options.name.trim().slice(0, 40) : "Private date";
    this.state.started = false;
    await this.setPrivate(true);
    this.setPatchRate(50);
    this.onMessage("chat", (client, value: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player?.connected || !this.state.started) return;
      const text = cleanChat(value);
      const now = Date.now();
      if (!text || now - (this.lastChat.get(client.sessionId) ?? 0) < 600) return;
      this.lastChat.set(client.sessionId, now);
      const message = new ChatState();
      message.id = ++this.chatSequence; message.playerId = client.sessionId;
      message.name = player.name; message.text = text;
      this.state.chat.set(String(message.id), message);
      while (this.state.chat.size > CHAT_HISTORY) {
        const oldest = this.state.chat.keys().next().value;
        if (oldest === undefined) break;
        this.state.chat.delete(oldest);
      }
    });
    this.onMessage("music", (client, value: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player?.connected || !this.state.started || !value || typeof value !== "object") return;
      const command = value as { action?: unknown; expectedIndex?: unknown };
      const music = this.state.music;
      if (!Number.isSafeInteger(command.expectedIndex) || command.expectedIndex !== music.trackIndex) return;
      if (command.action === "toggle") {
        if (music.playing) music.position = Math.max(0, (Date.now() - music.startedAt) / 1000);
        else music.startedAt = Date.now() - music.position * 1000;
        music.playing = !music.playing;
      } else if (command.action === "next" || command.action === "ended") {
        music.trackIndex = (music.trackIndex + 1) % MUSIC_TRACKS.length;
        music.position = 0;
        music.startedAt = Date.now();
      } else if (command.action === "previous") {
        music.trackIndex = (music.trackIndex + MUSIC_TRACKS.length - 1) % MUSIC_TRACKS.length;
        music.position = 0;
        music.startedAt = Date.now();
      } else return;
    });
    this.onMessage("ready", (client, value: unknown) => {
      if (this.giftRoom) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || this.state.started || typeof value !== "boolean") return;
      player.ready = value;
      if (this.state.players.size === 2 && [...this.state.players.values()].every((p) => p.ready && p.connected)) this.state.started = true;
    });
    this.onMessage("input", (client, value: Partial<MoveInput>) => {
      const sim = this.simulations.get(client.sessionId);
      if (!sim || !this.state.started || !value || !Number.isSafeInteger(value.seq) ||
        value.seq! <= sim.input.seq || value.seq! > 0xffffffff ||
        !Number.isFinite(value.x) || !Number.isFinite(value.z) || typeof value.run !== "boolean") return;
      const length = Math.max(1, Math.hypot(value.x!, value.z!));
      sim.input = this.couple.locked ? idle(value.seq!) : { seq: value.seq!, x: value.x! / length, z: value.z! / length, run: value.run };
      sim.received = Date.now();
    });
    this.onMessage("action", (client, value: unknown) => {
      const sim = this.simulations.get(client.sessionId);
      if (!sim || !this.state.started || this.couple.view.phase !== "idle" || this.destinations.riding(client.sessionId)) return;
      if (value === null || ACTIONS.some((action) => action === value)) {
        sim.input = idle(sim.input.seq);
        playAction(sim.runtime, value as typeof ACTIONS[number] | null);
      }
    });
    this.onMessage("interact", (client) => {
      const sim = this.simulations.get(client.sessionId);
      if (!sim || !this.state.started || this.couple.view.phase !== "idle" || this.destinations.riding(client.sessionId)) return;
      this.syncPartner(client.sessionId, sim);
      if (sim.runtime.hug) return;
      const other = [...this.simulations.entries()].find(([id]) => id !== client.sessionId);
      if (other && !this.state.players.get(other[0])?.connected) {
        sim.runtime.partner.x = 1000; sim.runtime.partner.z = 1000;
      }
      sim.input = idle(sim.input.seq);
      const nearby = nearbyInteraction(sim.runtime, world);
      if (nearby?.kind === "hug") { this.requestPair(client, "hug"); return; }
      const message = interact(sim.runtime, world);
      client.send("notice", message);
    });
    this.onMessage("couple-request", (client, kind: unknown) => {
      if (isPairKind(kind)) this.requestPair(client, kind);
    });
    this.onMessage("couple-answer", (client, accept: unknown) => {
      if (typeof accept !== "boolean") return;
      if (!this.couple.answer(client.sessionId, accept, this.connectedActors(), world))
        client.send("notice", "This interaction is no longer available.");
      this.publishPair();
    });
    this.onMessage("couple-cancel", (client) => {
      this.couple.cancel(client.sessionId);
      this.publishPair();
    });
    this.onMessage("restaurant", (client, value: unknown) => {
      if (!this.state.started || this.couple.view.phase !== "idle" || this.destinations.riding(client.sessionId) || !value || typeof value !== "object") return;
      const message = value as { type?: unknown; seat?: unknown; accept?: unknown; dish?: unknown; drink?: unknown };
      // Dropped players retain their chair during the reconnection window.
      const actors = this.allActors(), id = client.sessionId;
      if (!actors.has(id) || !this.state.players.get(id)?.connected) return;
      let ok = false;
      switch (message.type) {
        case "sit": ok = this.restaurant.sit(id, message.seat, actors, world); break;
        case "stand": ok = this.restaurant.stand(id, actors, world); break;
        case "invite": ok = this.connectedActors().size === 2 && this.restaurant.invite(id, message.seat, actors); break;
        case "answer": ok = this.restaurant.answer(id, message.accept, actors, world); break;
        case "cancel": ok = this.restaurant.cancel(id); break;
        case "order": ok = this.restaurant.order(id, message.dish, message.drink, actors); break;
        case "eat": ok = this.restaurant.eat(id, actors); break;
        case "clear": ok = this.restaurant.clear(id, actors); break;
      }
      if (!ok) client.send("notice", "That restaurant action is unavailable. Check your seat and table.");
      else {
        const sim = this.simulations.get(id);
        if (sim && (message.type === "sit" || message.type === "stand" || message.type === "answer")) sim.input = idle(sim.input.seq);
      }
      this.publishRestaurant();
    });
    this.onMessage("destination", (client, value: unknown) => {
      if (!this.state.started || this.couple.view.phase !== "idle" || !this.state.players.get(client.sessionId)?.connected ||
        !value || typeof value !== "object") return;
      const message = value as { type?: unknown; value?: unknown };
      const id = client.sessionId, actors = this.allActors();
      let ok: boolean;
      if (message.type === "travel") {
        ok = !this.restaurant.view.inviteTo && this.destinations.travel(id, message.value, actors, world);
      } else if (message.type === "board") {
        ok = !this.restaurant.view.inviteTo && this.destinations.board(id, actors);
      } else if (message.type === "exit-wheel") ok = this.destinations.exitWheel(id, actors);
      else ok = this.destinations.handle(id, message, actors);
      if (!ok) client.send("notice", "That activity is unavailable here. Move closer or finish your current interaction.");
      else {
        const sim = this.simulations.get(id);
        if (sim && (message.type === "travel" || message.type === "board" || message.type === "exit-wheel")) {
          sim.input = idle(sim.input.seq);
          const player = this.state.players.get(id);
          if (player) this.publish(player, sim.runtime, sim.input.seq);
        }
      }
      this.publishActivity();
    });
    this.onMessage("appearance", (client, value: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (player) player.appearance = JSON.stringify(parseLook(value, player.character));
    });
    this.setSimulationInterval(() => this.tick(), TICK_SECONDS * 1000);
  }

  onAuth(_client: Client, options: { giftPlayer?: unknown; displayName?: unknown }) {
    if (!this.giftRoom) return true;
    if (!isGiftPlayer(options?.giftPlayer)) throw new Error("Choose Ioana or Mehdi through the letter.");
    const name = GIFT_PLAYERS[options.giftPlayer].name;
    if ([...this.state.players.values()].some((p) => p.name === name)) throw new Error(`${name} is already in the room.`);
    return true;
  }

  onJoin(client: Client, options: { displayName?: unknown; looks?: unknown; giftPlayer?: unknown }) {
    const player = new PlayerState();
    player.id = client.sessionId;
    const gift = this.giftRoom && isGiftPlayer(options?.giftPlayer) ? GIFT_PLAYERS[options.giftPlayer] : null;
    if (gift && [...this.state.players.values()].some((p) => p.name === gift.name)) throw new Error("This player is already connected.");
    player.name = gift?.name ?? (typeof options?.displayName === "string" && options.displayName.trim() ? options.displayName.trim().slice(0, 24) : "Guest");
    player.character = gift?.character ?? ([...this.state.players.values()].some((p) => p.character === "adrian") ? "mira" : "adrian");
    player.ready = this.giftRoom;
    player.appearance = JSON.stringify(parseLook(options?.looks, player.character));
    const runtime = createRuntime();
    runtime.x = player.character === "adrian" ? -1.1 : 1.1;
    runtime.partner.x = 1000; runtime.partner.z = 1000;
    this.simulations.set(client.sessionId, { runtime, input: idle(), received: 0 });
    this.destinations.add(client.sessionId);
    this.publishActivity();
    this.state.players.set(client.sessionId, player);
    this.publish(player, runtime, 0);
    this.refreshGiftReadiness();
  }

  private refreshGiftReadiness() {
    if (!this.giftRoom) return;
    for (const player of this.state.players.values()) player.ready = player.connected;
    const connected = [...this.state.players.values()].filter((p) => p.connected);
    this.state.started = connected.length === 2 || connected.some((p) => p.name === "Mehdi");
  }

  async onDrop(client: Client) {
    const player = this.state.players.get(client.sessionId);
    const sim = this.simulations.get(client.sessionId);
    if (player) player.connected = false;
    this.refreshGiftReadiness();
    if (sim) { sim.input = idle(sim.input.seq); sim.received = 0; }
    if (this.couple.view.from === client.sessionId || this.couple.view.to === client.sessionId) this.couple.finish(this.allActors());
    this.publishPair();
    this.restaurant.disconnect(); this.publishRestaurant();
    this.destinations.exitWheel(client.sessionId, this.allActors()); this.publishActivity();
    try { await this.allowReconnection(client, 30); } catch { /* onLeave handles expiry */ }
  }

  onReconnect(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = true;
    this.refreshGiftReadiness();
  }

  onLeave(client: Client) {
    this.lastChat.delete(client.sessionId);
    this.couple.finish(this.allActors());
    this.publishPair();
    this.restaurant.disconnect(); this.publishRestaurant();
    this.destinations.remove(client.sessionId, this.allActors()); this.publishActivity();
    this.simulations.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
    this.state.started = false;
    for (const [id, player] of this.state.players) {
      player.ready = this.giftRoom && player.connected;
      const sim = this.simulations.get(id);
      if (sim) { sim.runtime.hug = null; sim.runtime.action = null; sim.input = idle(sim.input.seq); this.publish(player, sim.runtime, sim.input.seq); }
    }
    this.refreshGiftReadiness();
  }

  onDispose() { codes.delete(this.roomId); this.simulations.clear(); }

  private connectedActors() {
    return new Map([...this.simulations].filter(([id]) => this.state.players.get(id)?.connected)
      .map(([id, sim]) => [id, sim.runtime]));
  }
  private allActors() { return new Map([...this.simulations].map(([id, sim]) => [id, sim.runtime])); }
  private requestPair(client: Client, kind: PairKind) {
    const actors = this.connectedActors();
    const other = [...actors.keys()].find((id) => id !== client.sessionId);
    if (!this.state.started || this.destinations.riding(client.sessionId) || (other && this.destinations.riding(other)) ||
      this.restaurant.view.inviteTo || !other || !this.couple.request(kind, client.sessionId, other, actors, world)) {
      client.send("notice", "Move closer to your partner or finish the current interaction first.");
      return;
    }
    this.publishPair();
  }
  private publishPair() { Object.assign(this.state.pair, this.couple.view); }
  private publishActivity() {
    const state = this.state.activity, view = this.destinations.view;
    const { players, ...fields } = view;
    Object.assign(state, fields);
    for (const key of state.players.keys()) if (!players.some((p) => p.id === key)) state.players.delete(key);
    for (const player of players) {
      let entry = state.players.get(player.id);
      if (!entry) { entry = new ActivityPlayerState(); state.players.set(player.id, entry); }
      Object.assign(entry, player);
    }
  }
  private publishRestaurant() {
    const state = this.state.restaurant, view = this.restaurant.view;
    state.inviteFrom = view.inviteFrom; state.inviteTo = view.inviteTo; state.inviteSeat = view.inviteSeat;
    for (const key of state.orders.keys()) if (!view.orders.some((o) => o.table === key)) state.orders.delete(key);
    for (const order of view.orders) {
      let meal = state.orders.get(order.table);
      if (!meal) { meal = new MealState(); state.orders.set(order.table, meal); }
      Object.assign(meal, order);
    }
  }

  private syncPartner(id: string, sim: Simulation) {
    const other = [...this.simulations.entries()].find(([key]) => key !== id);
    if (other) copyActor(sim.runtime.partner, other[1].runtime);
    else { sim.runtime.partner.x = 1000; sim.runtime.partner.z = 1000; }
  }

  private tick() {
    if (!this.state.started) return;
    this.restaurant.tick(TICK_SECONDS, this.allActors());
    this.publishRestaurant();
    this.destinations.tick(TICK_SECONDS, this.allActors());
    this.publishActivity();
    const wasLocked = this.couple.locked;
    this.couple.tick(TICK_SECONDS, this.connectedActors(), world);
    this.publishPair();
    if (wasLocked || this.couple.locked) {
      for (const [id, sim] of this.simulations) {
        const player = this.state.players.get(id);
        sim.input = idle(sim.input.seq);
        sim.runtime.velocity.x = sim.runtime.velocity.z = 0;
        if (player) this.publish(player, sim.runtime, sim.input.seq);
      }
      return;
    }
    for (const [id, sim] of this.simulations) {
      const player = this.state.players.get(id);
      if (!player) continue;
      if (this.destinations.riding(id)) { this.publish(player, sim.runtime, sim.input.seq); continue; }
      this.syncPartner(id, sim);
      const input = player.connected && Date.now() - sim.received < 250 ? sim.input : idle(sim.input.seq);
      stepRuntime(sim.runtime, world, TICK_SECONDS, input);
      this.publish(player, sim.runtime, sim.input.seq);
    }
  }

  private publish(player: PlayerState, runtime: CityRuntime, ack: number) {
    player.x = runtime.x; player.z = runtime.z; player.y = runtime.y; player.heading = runtime.heading;
    player.action = runtime.action ?? ""; player.actionTime = runtime.actionTime;
    player.locomotion = runtime.locomotion; player.seated = runtime.seated ?? "";
    player.vx = runtime.velocity.x; player.vz = runtime.velocity.z; player.ack = ack;
  }
}
