"use client";

import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { applyAppearance, createCharacterInstance, type CharacterAsset } from "@/lib/characters/assets";
import { characterState, type CityRuntime } from "@/lib/city/runtime";
import type { Appearance, CharacterId } from "@/lib/characters/types";
import type { ChatMessage } from "@/lib/networking/chat";
import chatStyles from "./room-chat.module.css";
import { PAIR_CLIPS, pairClipTime, pairPose } from "@/lib/city/couple-animation";
import { createCoupleProps } from "@/lib/city/couple-props";
import { ease, RELEASE_SECONDS, PAIR_SPECS } from "@/lib/city/couple";
import type { Rotations } from "@/lib/city/couple-animation";

export function CharacterModel({ id, asset, appearance, runtime, bubble }: {
  id: CharacterId;
  asset: CharacterAsset;
  appearance: Appearance;
  runtime: CityRuntime;
  bubble?: ChatMessage;
}) {
  const group = useRef<THREE.Group>(null);
  const current = useRef("");
  const lastPose = useRef<{ version: number; rotations: Rotations; weight: number } | null>(null);
  const animation = useMemo(() => {
    const instance = createCharacterInstance(asset);
    const mixer = new THREE.AnimationMixer(instance.scene);
    const actions = new Map(asset.clips.map((clip) => [clip.name, mixer.clipAction(clip)]));
    const bones = new Map<string, { bone: THREE.Object3D; base: THREE.Quaternion; changed: boolean }>();
    for (const name of ["ArmL", "ArmR", "ForearmL", "ForearmR", "Head", "Chest", "Hips"]) {
      const bone = instance.scene.getObjectByName(name);
      if (bone) bones.set(name, { bone, base: bone.quaternion.clone(), changed: false });
    }
    return { instance, mixer, actions, bones, props: createCoupleProps(instance.scene), target: new THREE.Quaternion(), euler: new THREE.Euler() };
  }, [asset]);

  useEffect(() => {
    applyAppearance(animation.instance.scene, appearance);
  }, [animation, appearance]);

  useEffect(() => () => {
    animation.mixer.stopAllAction();
    animation.mixer.uncacheRoot(animation.instance.scene);
    animation.props.dispose();
    animation.instance.dispose();
  }, [animation]);

  useFrame((_, delta) => {
    for (const entry of animation.bones.values()) {
      if (entry.changed) { entry.bone.quaternion.copy(entry.base); entry.changed = false; }
    }
    const actor = characterState(runtime, id);
    if (group.current) {
      group.current.visible = id === runtime.active || runtime.partnerPresent;
      const pose = id === runtime.active ? runtime.renderPose ?? actor : actor;
      group.current.position.set(pose.x, pose.y, pose.z);
      group.current.rotation.y = pose.heading;
    }
    const pair = runtime.pair?.phase === "active" ? runtime.pair : null;
    const flowers = pair?.kind === "flowers";
    const giving = flowers && pair.elapsed < PAIR_SPECS.flowers.seconds / 2;
    animation.props.setVisible(
      !!flowers && id === pair.initiator && !!giving,
      !!flowers && id !== pair.initiator && !giving,
      pair?.kind === "selfie" && id === pair.initiator,
    );
    const name = pair ? PAIR_CLIPS[pair.kind] : actor.action === "Eat" ? "Sit" : actor.action ?? actor.locomotion;
    if (name !== current.current) {
      const previous = animation.actions.get(current.current);
      const next = animation.actions.get(name);
      if (next) {
        const once = name === "Wave" || name === "Hug" || name === "TurnLeft" || name === "TurnRight";
        next.reset();
        if (actor.action) next.time = Math.min(actor.actionTime, Math.max(0, next.getClip().duration - 0.001));
        next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
        next.clampWhenFinished = once;
        next.setEffectiveWeight(1).setEffectiveTimeScale(1).fadeIn(0.18).play();
        previous?.fadeOut(0.18);
        current.current = name;
      }
    }
    animation.mixer.update(Math.min(delta, 0.05));
    if (!pair && actor.action === "Eat") {
      const t = actor.actionTime;
      const weight = Math.min(1, t * 4, Math.max(0, (4.8 - t) * 4));
      const bite = (1 - Math.cos(t * Math.PI * 2 / 2.4)) / 2;
      const rotations = { ArmR: [-0.55 - bite * 0.68, 0, -0.18], ForearmR: [-0.35 - bite * 1.0, 0, 0], Head: [0.08 + bite * 0.15, 0, 0] };
      for (const [name, rotation] of Object.entries(rotations)) {
        const entry = animation.bones.get(name);
        if (!entry) continue;
        entry.base.copy(entry.bone.quaternion);
        animation.target.setFromEuler(animation.euler.set(rotation[0]!, rotation[1]!, rotation[2]!));
        entry.bone.quaternion.slerp(animation.target, weight);
        entry.changed = true;
      }
    } else if (pair) {
      const action = animation.actions.get(name);
      if (action) {
        action.time = pairClipTime(pair.kind, pair.elapsed, action.getClip().duration);
        animation.mixer.update(0);
      }
      const pose = pairPose(pair.kind, id === pair.initiator, pair.elapsed);
      lastPose.current = { version: pair.version, ...pose };
      for (const [name, rotation] of Object.entries(pose.rotations)) {
        const entry = animation.bones.get(name);
        if (!entry) continue;
        entry.base.copy(entry.bone.quaternion);
        animation.target.setFromEuler(animation.euler.set(...rotation));
        entry.bone.quaternion.slerp(animation.target, pose.weight);
        entry.changed = true;
      }
    } else if (runtime.pair?.phase === "release" && lastPose.current?.version === runtime.pair.version) {
      const pose = lastPose.current;
      const weight = pose.weight * (1 - ease(runtime.pair.elapsed / RELEASE_SECONDS));
      for (const [name, rotation] of Object.entries(pose.rotations)) {
        const entry = animation.bones.get(name);
        if (!entry) continue;
        entry.base.copy(entry.bone.quaternion);
        animation.target.setFromEuler(animation.euler.set(...rotation));
        entry.bone.quaternion.slerp(animation.target, weight);
        entry.changed = true;
      }
    } else {
      lastPose.current = null;
    }
  });

  return (
    <group ref={group}>
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.40, 20]} />
        <meshBasicMaterial color="#39372e" transparent opacity={0.24} depthWrite={false} />
      </mesh>
      <primitive object={animation.instance.scene} />
      {bubble && <Html position={[0, 2.25, 0]} center zIndexRange={[8, 7]} style={{ pointerEvents: "none" }}>
        <div key={bubble.id} className={chatStyles.bubble}>{bubble.text}</div>
      </Html>}
    </group>
  );
}
