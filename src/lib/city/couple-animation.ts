import { ease, PAIR_SPECS, type PairKind } from "./couple";

/** Base clips are sampled from the shared server timeline. */
export const PAIR_CLIPS: Record<PairKind, string> = { hug: "Hug", hands: "Idle", kiss: "Idle", dance: "Dance", sit: "Sit", wave: "Wave", flowers: "Idle", selfie: "Idle" };
export function pairClipTime(kind: PairKind, elapsed: number, duration: number) {
  if (kind === "sit") return Math.min(0.5, duration - 0.001);
  return kind === "dance" ? elapsed % duration : Math.min(duration - 0.001, elapsed / PAIR_SPECS[kind].seconds * duration);
}
export type Rotations = Record<string, [number, number, number]>;

export function pairPose(kind: PairKind, initiator: boolean, elapsed: number): { rotations: Rotations; weight: number } {
  const weight = ease(elapsed / 0.25) * ease((PAIR_SPECS[kind].seconds - elapsed) / 0.25);
  if (kind === "hands") return {
    weight,
    rotations: initiator
      ? { ArmL: [-0.13, 0, 0.23], ForearmL: [-0.08, 0, 0], Head: [0, 0.09, 0] }
      : { ArmR: [-0.13, 0, -0.23], ForearmR: [-0.08, 0, 0], Head: [0, -0.09, 0] },
  };
  if (kind === "kiss") return {
    weight,
    rotations: {
      Chest: [0.13, 0, 0], Head: [-0.08, 0, initiator ? 0.16 : -0.16],
      ArmL: [-0.12, 0, 0.06], ArmR: [-0.12, 0, -0.06],
    },
  };
  if (kind === "flowers") return {
    weight,
    rotations: initiator
      ? { ArmR: [-1.18, 0, -0.08], ForearmR: [-0.15, 0, 0], Chest: [0.04, 0, 0], Head: [0, 0, -0.08] }
      : { ArmL: [-1.1, 0, 0.08], ForearmL: [-0.2, 0, 0], Head: [0.05, 0, 0.08] },
  };
  if (kind === "selfie") return {
    weight,
    rotations: initiator
      ? { ArmR: [-1.35, 0, -0.48], ForearmR: [-0.08, 0, 0], Head: [-0.05, -0.2, -0.08] }
      : { Head: [-0.04, -0.28, 0.12], Chest: [0, -0.08, 0.03] },
  };
  return { rotations: {}, weight };
}
