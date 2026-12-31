import { ALIGN_SECONDS, RELEASE_SECONDS, REQUEST_SECONDS, EMPTY_PAIR, PAIR_SPECS, angleDifference, applyPairPose, ease, pairLocked, planPair, type PairKind, type PairPose, type PairView } from "../src/lib/city/couple";
import type { ActorState } from "../src/lib/city/runtime";
import type { CityWorld } from "../src/lib/city/world";

type Actors = Map<string, ActorState>;
type Plan = { from: [PairPose, PairPose]; to: [PairPose, PairPose]; exits?: [PairPose, PairPose]; releaseFrom?: [PairPose, PairPose] };
const pose = (actor: ActorState): PairPose => ({ x: actor.x, z: actor.z, heading: actor.heading });

/** One interaction per room. Only the recipient can accept, either participant can cancel. */
export class CoupleMachine {
  view: PairView = { ...EMPTY_PAIR };
  private plan: Plan | null = null;

  get locked() { return pairLocked(this.view.phase); }
  reset() {
    this.view = { ...EMPTY_PAIR, version: this.view.version };
    this.plan = null;
  }
  request(kind: PairKind, from: string, to: string, actors: Actors, world: CityWorld) {
    if (this.view.phase !== "idle" || from === to) return false;
    const a = actors.get(from), b = actors.get(to);
    if (!a || !b || a.seated || b.seated || !planPair(kind, a, b, world)) return false;
    this.view = { version: this.view.version + 1, kind, phase: "pending", from, to, elapsed: 0 };
    return true;
  }
  answer(id: string, accept: boolean, actors: Actors, world: CityWorld) {
    if (this.view.phase !== "pending" || id !== this.view.to) return false;
    if (!accept) { this.reset(); return true; }
    const a = actors.get(this.view.from), b = actors.get(this.view.to);
    const targets = a && b && !a.seated && !b.seated && this.view.kind
      ? planPair(this.view.kind, a, b, world) : null;
    if (!a || !b || !targets) { this.reset(); return false; }
    this.plan = { from: [pose(a), pose(b)], to: targets, exits: [pose(a), pose(b)] };
    if (this.view.kind === "sit") {
      const exit = (p: PairPose): PairPose => ({ ...p, x: p.x + Math.sin(p.heading) * 1.1, z: p.z + Math.cos(p.heading) * 1.1 });
      this.plan.exits = [exit(targets[0]), exit(targets[1])];
    }
    this.view.phase = "align"; this.view.elapsed = 0;
    return true;
  }
  cancel(id: string) {
    if (id !== this.view.from && id !== this.view.to) return false;
    if (this.view.phase === "pending") this.reset();
    else if (this.view.phase !== "idle" && this.view.phase !== "release") {
      this.view.phase = "release"; this.view.elapsed = 0;
    }
    return true;
  }
  finish(actors: Actors) {
    if (this.plan?.exits) {
      const a = actors.get(this.view.from), b = actors.get(this.view.to);
      if (a) applyPairPose(a, this.plan.exits[0]);
      if (b) applyPairPose(b, this.plan.exits[1]);
    }
    this.reset();
  }
  tick(dt: number, actors: Actors, world: CityWorld) {
    const v = this.view;
    if (v.phase === "idle") return;
    v.elapsed += dt;
    const a = actors.get(v.from), b = actors.get(v.to);
    if (!a || !b) { this.reset(); return; }
    if (v.phase === "pending") {
      if (v.elapsed >= REQUEST_SECONDS || !v.kind || !planPair(v.kind, a, b, world)) this.reset();
      return;
    }
    if (v.phase === "align" && this.plan) {
      const t = ease(v.elapsed / ALIGN_SECONDS);
      for (const [i, actor] of [a, b].entries()) {
        const start = this.plan.from[i]!, end = this.plan.to[i]!;
        applyPairPose(actor, {
          x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t,
          heading: start.heading + angleDifference(start.heading, end.heading) * t,
        });
      }
      if (v.elapsed >= ALIGN_SECONDS) { v.phase = "active"; v.elapsed = 0; }
    } else if (v.phase === "active" && v.kind && v.elapsed >= PAIR_SPECS[v.kind].seconds) {
      v.phase = "release"; v.elapsed = 0;
    } else if (v.phase === "release") {
      if (this.plan?.exits) {
        this.plan.releaseFrom ??= [pose(a), pose(b)];
        const t = ease(v.elapsed / RELEASE_SECONDS);
        for (const [i, actor] of [a, b].entries()) {
          const start = this.plan.releaseFrom[i]!, end = this.plan.exits[i]!;
          applyPairPose(actor, {
            x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t,
            heading: start.heading + angleDifference(start.heading, end.heading) * t,
          });
        }
      }
      if (v.elapsed >= RELEASE_SECONDS) this.finish(actors);
    }
  }
}
