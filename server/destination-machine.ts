import { canStand, type CityWorld } from "../src/lib/city/world";
import type { CityRuntime } from "../src/lib/city/runtime";
import { ARRIVAL, DESTINATIONS, KIOSK, destinationAt, isDestination } from "../src/lib/locations";
import { EMPTY_ACTIVITY, GAME_PREVIEW, MOVIE_SECONDS, MOVIES, WHEEL, activityPlayer, nearFeature, wheelPose, type ActivityPlayer, type ActivityView } from "../src/lib/locations/activity";

type Actors = Map<string, CityRuntime>;
export class DestinationMachine {
  view: ActivityView = { ...EMPTY_ACTIVITY, players: [] };
  add(id: string) { this.view.players.push({ id, vote: "", progress: 0, score: 0, slot: -1 }); }
  remove(id: string, actors: Actors) {
    this.exitWheel(id, actors);
    this.view.players = this.view.players.filter((p) => p.id !== id);
    if (this.view.players.length < 2) this.view.movie = "";
    this.view.players.forEach((p) => { p.vote = ""; });
  }
  private player(id: string) { return activityPlayer(this.view, id); }
  riding(id: string) { return (this.player(id)?.slot ?? -1) >= 0; }
  travel(id: string, target: unknown, actors: Actors, world: CityWorld) {
    const a = actors.get(id);
    if (!a || a.seated || this.riding(id)) return false;
    const here = destinationAt(DESTINATIONS, a.x, a.z);
    let x: number, z: number;
    if (target === "square") {
      if (!here || Math.hypot(a.x - here.x - ARRIVAL.x, a.z - here.z - ARRIVAL.z) > 3) return false;
      x = KIOSK.x + 2; z = KIOSK.z + 1.5;
    } else {
      if (here || !isDestination(target) || Math.hypot(a.x - KIOSK.x, a.z - KIOSK.z) > 3.2) return false;
      const d = DESTINATIONS.find((item) => item.id === target)!;
      x = d.x + ARRIVAL.x; z = d.z + ARRIVAL.z;
    }
    const others = [...actors].filter(([key]) => key !== id).map(([, p]) => p);
    const spot = [0, 1.2, -1.2, 2.4].map((offset) => ({ x: x + offset, z }))
      .find((p) => canStand(p.x, p.z, world.colliders) && others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 0.8));
    if (!spot) return false;
    a.x = spot.x; a.z = spot.z; a.y = here ? 0 : 0.16; a.heading = Math.PI;
    a.action = null; a.actionTime = 0; a.locomotion = "Idle"; a.velocity.x = a.velocity.z = 0;
    const p = this.player(id);
    if (p && here?.id === "cinema") p.vote = "";
    return true;
  }
  handle(id: string, message: { type?: unknown; value?: unknown }, actors: Actors) {
    const a = actors.get(id), p = this.player(id);
    if (!a || !p || this.riding(id) || a.seated && message.type !== "vote" && message.type !== "stop-movie") return false;
    const here = destinationAt(DESTINATIONS, a.x, a.z)?.id;
    if (message.type === "fountain" && here === "park" && nearFeature(a, "park", 0, -3, 4.8)) {
      this.view.fountain = !this.view.fountain; return true;
    }
    if (message.type === "vote" && here === "cinema" && !this.view.movie && MOVIES.some((m) => m.id === message.value)) {
      p.vote = message.value as string;
      const voters = [...actors].filter(([, actor]) => destinationAt(DESTINATIONS, actor.x, actor.z)?.id === "cinema");
      if (voters.length === 2 && voters.every(([key]) => this.player(key)?.vote === p.vote)) {
        this.view.movie = p.vote; this.view.movieTime = 0;
        this.view.players.forEach((item) => { item.vote = ""; });
      }
      return true;
    }
    if (message.type === "stop-movie" && here === "cinema" && this.view.movie) {
      this.view.movie = ""; this.view.movieTime = 0; return true;
    }
    if (message.type === "game-start" && here === "fair" && nearFeature(a, "fair", -10, -1, 4) &&
      (this.view.gamePhase === "idle" || this.view.gamePhase === "done")) {
      this.view.round++; this.view.gameTime = 0; this.view.gamePhase = "preview";
      this.view.sequence = Array.from({ length: 5 }, (_, i) => String((this.view.round * 3 + i * i + i * this.view.round) % 4)).join("");
      this.view.players.forEach((item) => { item.progress = 0; }); return true;
    }
    if (message.type === "game-press" && here === "fair" && nearFeature(a, "fair", -10, -1, 4) &&
      this.view.gamePhase === "play" && typeof message.value === "string" && /^[0-3]$/.test(message.value) && p.progress < 5) {
      if (this.view.sequence[p.progress] === message.value) p.progress++;
      else p.progress = 0;
      if (p.progress === 5) p.score++;
      return true;
    }
    return false;
  }
  board(id: string, actors: Actors) {
    const a = actors.get(id), p = this.player(id);
    if (!a || !p || a.seated || this.riding(id) || !nearFeature(a, "fair", WHEEL.x, WHEEL.stationZ, 2.3) ||
      this.view.wheelPhase === "riding") return false;
    const used = this.view.players.map((item) => item.slot);
    const slot = [0, 1].find((n) => !used.includes(n));
    if (slot === undefined) return false;
    p.slot = slot;
    if (this.view.wheelPhase === "idle") { this.view.wheelPhase = "boarding"; this.view.wheelTime = 0; }
    Object.assign(a, wheelPose(slot, "boarding", 0)); a.velocity.x = a.velocity.z = 0;
    return true;
  }
  exitWheel(id: string, actors: Actors) {
    const p = this.player(id), a = actors.get(id);
    if (!p || p.slot < 0 || !a) return false;
    const d = DESTINATIONS.find((item) => item.id === "fair")!;
    a.x = d.x + (p.slot === 0 ? -0.7 : 0.7); a.z = d.z + WHEEL.stationZ + 0.4; a.y = 0.16;
    a.action = null; a.actionTime = 0; a.seated = null; a.locomotion = "Idle"; a.velocity.x = a.velocity.z = 0;
    p.slot = -1;
    if (!this.view.players.some((item) => item.slot >= 0)) { this.view.wheelPhase = "idle"; this.view.wheelTime = 0; }
    return true;
  }
  tick(dt: number, actors: Actors) {
    if (this.view.movie) {
      this.view.movieTime += dt;
      if (this.view.movieTime >= MOVIE_SECONDS) { this.view.movie = ""; this.view.movieTime = 0; }
    }
    if (this.view.wheelPhase !== "idle") {
      this.view.wheelTime += dt;
      if (this.view.wheelPhase === "boarding" && this.view.wheelTime >= WHEEL.boarding) {
        this.view.wheelPhase = "riding"; this.view.wheelTime = 0;
      } else if (this.view.wheelPhase === "riding" && this.view.wheelTime >= WHEEL.duration) {
        for (const p of this.view.players as ActivityPlayer[]) this.exitWheel(p.id, actors);
      }
      for (const p of this.view.players) {
        const a = actors.get(p.id);
        if (a && p.slot >= 0) Object.assign(a, wheelPose(p.slot, this.view.wheelPhase, this.view.wheelTime));
      }
    }
    if (this.view.gamePhase === "preview" || this.view.gamePhase === "play") {
      this.view.gameTime += dt;
      if (this.view.gamePhase === "preview" && this.view.gameTime >= GAME_PREVIEW) this.view.gamePhase = "play";
      if (this.view.gamePhase === "play" && (this.view.gameTime >= 30 ||
        [...actors.values()].every((a) => !nearFeature(a, "fair", -10, -1, 4)) ||
        [...actors].filter(([, a]) => nearFeature(a, "fair", -10, -1, 4)).every(([id]) => this.player(id)?.progress === 5))) {
        this.view.gamePhase = "done";
      }
    }
    for (const [id, a] of actors) if (destinationAt(DESTINATIONS, a.x, a.z)?.id !== "cinema") {
      const p = this.player(id); if (p) p.vote = "";
    }
  }
}
