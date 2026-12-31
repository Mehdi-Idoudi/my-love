import { mkdir, writeFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The exporter uses the browser FileReader API even when exporting binary GLB.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => { this.result = result; this.onloadend?.(); });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = "data:" + blob.type + ";base64," + Buffer.from(result).toString("base64");
      this.onloadend?.();
    });
  }
};

const output = new URL("../public/characters/", import.meta.url);
await mkdir(output, { recursive: true });

function makeCharacter(kind) {
  const feminine = kind === "mira";
  const scene = new THREE.Group();
  scene.name = kind === "adrian" ? "Adrian" : "Mira";
  const bones = [];
  const byName = {};
  function bone(name, parent, x, y, z) {
    const joint = new THREE.Bone();
    joint.name = name;
    joint.position.set(x, y, z);
    if (parent) byName[parent].add(joint);
    else scene.add(joint);
    byName[name] = joint;
    bones.push(joint);
    return joint;
  }
  bone("Root", null, 0, 0, 0);
  bone("Hips", "Root", 0, 0.94, 0);
  bone("Spine", "Hips", 0, 0.19, 0);
  bone("Chest", "Spine", 0, 0.23, 0);
  bone("Neck", "Chest", 0, 0.17, 0);
  bone("Head", "Neck", 0, 0.12, 0);
  for (const [side, sign] of [["L", 1], ["R", -1]]) {
    bone("Thigh" + side, "Hips", sign * 0.115, -0.045, 0);
    bone("Shin" + side, "Thigh" + side, 0, -0.42, 0);
    bone("Foot" + side, "Shin" + side, 0, -0.40, 0);
    bone("Arm" + side, "Chest", sign * (feminine ? 0.235 : 0.26), 0.06, 0);
    bone("Forearm" + side, "Arm" + side, 0, -0.32, 0);
    bone("Hand" + side, "Forearm" + side, 0, -0.28, 0);
  }
  scene.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const parts = new Map();
  const colors = {
    Skin: feminine ? "#c79372" : "#b98160",
    Hair: feminine ? "#51352c" : "#3a302c",
    Outfit: feminine ? "#667a82" : "#496c60",
    Accent: "#d7ad69",
    Boots: "#514036",
    Eyes: "#4a675d",
    Whites: "#eee4d4",
    Lip: "#9c6457",
  };
  const materials = Object.fromEntries(Object.entries(colors).map(([name, color]) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: name === "Accent" ? 0.46 : 0.83, metalness: name === "Accent" ? 0.2 : 0 });
    material.name = name;
    return [name, material];
  }));
  const sphere = () => new THREE.SphereGeometry(1, 12, 8);
  const box = () => new THREE.BoxGeometry(1, 1, 1);
  const cylinder = (top = 1, bottom = 1) => new THREE.CylinderGeometry(top, bottom, 1, 12);
  function piece(group, material, joint, geometry, position, scale, rotation = [0, 0, 0]) {
    const transform = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...scale),
    );
    transform.premultiply(byName[joint].matrixWorld);
    geometry.applyMatrix4(transform);
    const count = geometry.attributes.position.count;
    const indices = new Uint16Array(count * 4);
    const weights = new Float32Array(count * 4);
    const boneIndex = bones.indexOf(byName[joint]);
    for (let i = 0; i < count; i++) { indices[i * 4] = boneIndex; weights[i * 4] = 1; }
    geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
    if (!parts.has(group)) parts.set(group, { material, geometries: [] });
    parts.get(group).geometries.push(geometry);
  }
  const ball = (group, mat, joint, pos, scale, rot) => piece(group, mat, joint, sphere(), pos, scale, rot);
  const cube = (group, mat, joint, pos, scale, rot) => piece(group, mat, joint, box(), pos, scale, rot);
  const cone = (group, mat, joint, pos, scale, top, bottom, rot) => piece(group, mat, joint, cylinder(top, bottom), pos, scale, rot);

  // Face, ears, expressive eyes and a layered scalp.
  ball("Skin", "Skin", "Head", [0, 0.11, 0.012], [0.195, 0.235, 0.182]);
  for (const s of [-1, 1]) {
    ball("Skin", "Skin", "Head", [s * 0.191, 0.10, 0], [0.04, 0.065, 0.038]);
    ball("Whites", "Whites", "Head", [s * 0.075, 0.14, 0.17], [0.052, 0.03, 0.022]);
    ball("Eyes", "Eyes", "Head", [s * 0.074, 0.14, 0.19], [0.023, 0.025, 0.012]);
    ball("Whites", "Whites", "Head", [s * 0.074 - 0.006, 0.15, 0.20], [0.006, 0.006, 0.005]);
    ball("Hair_Base", "Hair", "Head", [s * 0.078, 0.193, 0.163], [0.061, 0.014, 0.018], [0, 0, s * 0.12]);
    ball("Accent", "Accent", "Head", [s * 0.197, 0.05, 0.015], [0.018, 0.024, 0.018]);
  }
  ball("Skin", "Skin", "Head", [0, 0.105, 0.19], [0.032, 0.049, 0.04]);
  ball("Lip", "Lip", "Head", [0, 0.04, 0.173], [0.047, 0.012, 0.014]);
  cone("Skin", "Skin", "Neck", [0, 0.015, 0], [0.095, 0.19, 0.095], 0.8, 1);
  ball("Hair_Base", "Hair", "Head", [0, 0.20, -0.048], [0.204, 0.19, 0.19]);
  for (const s of [-1, 1])
    ball("Hair_Base", "Hair", "Head", [s * 0.177, 0.12, -0.045], [0.049, 0.13, 0.095]);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.068;
    ball("Hair_Crop", "Hair", "Head", [x, 0.253 - Math.abs(x) * 0.22, 0.077], [0.06, 0.083, 0.084], [0, 0, -0.16]);
    ball("Hair_Sweep", "Hair", "Head", [x, 0.265 - x * 0.32, 0.08], [0.062, 0.10, 0.09], [0, 0, -0.58]);
    ball("Hair_Long", "Hair", "Head", [x, 0.245 - x * 0.16, 0.075], [0.064, 0.086, 0.09], [0, 0, -0.35]);
    ball("Hair_Long", "Hair", "Head", [x * 1.05, -0.045, -0.155 - Math.cos(x * 8) * 0.025], [0.072, 0.235, 0.08], [0.12, 0, -x * 0.3]);
  }

  // Tailored layers share a skeleton and can be swapped independently of color.
  ball("Outfit_Base", "Outfit", "Hips", [0, -0.015, 0], [feminine ? 0.19 : 0.20, 0.14, 0.145]);
  cone("Outfit_Base", "Outfit", "Spine", [0, 0.025, 0], [0.18, 0.30, 0.13], 1.04, 1.05);
  for (const style of ["Outfit_Coat", "Outfit_Jacket"]) {
    const coat = style === "Outfit_Coat";
    cone(style, "Outfit", "Chest", [0, -0.075, 0], [feminine ? 0.22 : 0.245, 0.36, 0.145], 1, 0.78);
    cone(style, "Outfit", "Hips", [0, coat ? -0.10 : 0.015, 0],
      [feminine ? 0.205 : 0.22, coat ? 0.38 : 0.15, 0.15], 0.82, coat ? 1.18 : 1);
    for (const s of [-1, 1]) {
      cube(style, "Outfit", "Chest", [s * 0.078, 0.008, 0.132], [0.07, 0.22, 0.024], [0, 0, s * 0.22]);
      if (coat) ball(style, "Outfit", "Hips", [s * 0.105, -0.17, -0.08], [0.09, 0.22, 0.08], [-0.12, 0, s * 0.08]);
    }
  }
  cone("Accent", "Accent", "Hips", [0, 0.09, 0], [0.187, 0.045, 0.14], 1, 1);
  cube("Accent", "Accent", "Hips", [0, 0.09, 0.145], [0.07, 0.055, 0.025]);
  cone("Accent", "Accent", "Neck", [0, -0.055, 0], [0.125, 0.085, 0.12], 1, 1.08);
  ball("Accent", "Accent", "Chest", [0.025, 0.015, 0.145], [0.042, 0.15, 0.023], [0, 0, -0.12]);
  for (const y of [-0.15, -0.055, 0.04])
    ball("Accent", "Accent", "Chest", [-0.035, y, 0.146], [0.017, 0.017, 0.013]);
  for (const [side, sign] of [["L", 1], ["R", -1]]) {
    ball("Outfit_Base", "Outfit", "Thigh" + side, [0, -0.19, 0], [0.102, 0.255, 0.11]);
    cone("Outfit_Base", "Outfit", "Shin" + side, [0, -0.13, 0], [0.083, 0.30, 0.085], 1.04, 0.86);
    cone("Boots", "Boots", "Shin" + side, [0, -0.30, 0], [0.088, 0.20, 0.09], 1, 0.9);
    ball("Boots", "Boots", "Foot" + side, [0, -0.005, 0.062], [0.085, 0.069, 0.168]);
    cube("Boots", "Boots", "Foot" + side, [0, -0.059, 0.061], [0.16, 0.028, 0.285]);
    ball("Outfit_Base", "Outfit", "Arm" + side, [0, -0.145, 0], [0.093, 0.222, 0.10]);
    cone("Outfit_Base", "Outfit", "Forearm" + side, [0, -0.13, 0], [0.075, 0.29, 0.077], 1, 0.83);
    cone("Accent", "Accent", "Forearm" + side, [0, -0.255, 0], [0.065, 0.045, 0.066], 1, 1);
    ball("Skin", "Skin", "Hand" + side, [0, -0.071, 0], [0.057, 0.105, 0.055]);
    ball("Skin", "Skin", "Hand" + side, [-sign * 0.043, -0.065, 0.025], [0.023, 0.065, 0.025]);
  }
  for (const [name, part] of parts) {
    const geometry = mergeGeometries(part.geometries, false);
    if (!geometry) throw new Error("Could not merge " + name);
    const mesh = new THREE.SkinnedMesh(geometry, materials[part.material]);
    mesh.name = name;
    mesh.bind(skeleton);
    scene.add(mesh);
    for (const item of part.geometries) item.dispose();
  }
  scene.updateMatrixWorld(true);
  return { scene, animations: makeAnimations(byName) };
}

function makeAnimations(bones) {
  const clips = [];
  // Poses are local Euler rotations in radians. HipsY is a local translation.
  function clip(name, duration, frames) {
    const tracks = [];
    const names = new Set(frames.flatMap((frame) => Object.keys(frame.pose).filter((key) => key !== "HipsY")));
    const times = frames.map((frame) => frame.t * duration);
    for (const name of names) {
      const values = [];
      let previous;
      for (const frame of frames) {
        const rot = frame.pose[name] || [0, 0, 0];
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
        if (previous && previous.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        values.push(...q.toArray());
        previous = q;
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(name + ".quaternion", times, values));
    }
    if (frames.some((frame) => frame.pose.HipsY !== undefined)) {
      tracks.push(new THREE.VectorKeyframeTrack("Hips.position", times,
        frames.flatMap((frame) => [0, frame.pose.HipsY ?? bones.Hips.position.y, 0])));
    }
    clips.push(new THREE.AnimationClip(name, duration, tracks));
  }
  const frame = (t, pose) => ({ t, pose });
  clip("Idle", 4, [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const b = Math.sin(t * Math.PI * 2);
    return frame(t, { Chest: [b * 0.025, 0, 0], Head: [0, b * 0.08, 0], ArmL: [0, 0, 0.08], ArmR: [0, 0, -0.08] });
  }));
  for (const [name, duration, stride, knee] of [["Walk", 0.85, 0.55, 0.52], ["Run", 0.56, 0.95, 0.95]]) {
    const frames = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, a = Math.sin(t * Math.PI * 2), b = Math.cos(t * Math.PI * 2);
      return frame(t, {
        ThighL: [stride * a, 0, 0], ThighR: [-stride * a, 0, 0],
        ShinL: [knee * Math.max(0, -b), 0, 0], ShinR: [knee * Math.max(0, b), 0, 0],
        FootL: [-0.2 * a, 0, 0], FootR: [0.2 * a, 0, 0],
        ArmL: [-stride * a * 0.8, 0, 0.09], ArmR: [stride * a * 0.8, 0, -0.09],
        ForearmL: [-0.23, 0, 0], ForearmR: [-0.23, 0, 0],
        Chest: [name === "Run" ? 0.17 : 0.06, a * 0.08, 0],
        HipsY: 0.94 - Math.abs(b) * (name === "Run" ? 0.055 : 0.025),
      });
    });
    clip(name, duration, frames);
  }
  for (const [name, s] of [["TurnLeft", 1], ["TurnRight", -1]]) {
    clip(name, 0.85, [
      frame(0, {}), frame(0.35, { Hips: [0, s * 0.25, 0], Chest: [0, s * 0.35, 0], ThighL: [-0.18, s * 0.18, 0] }),
      frame(0.7, { Hips: [0, s * 0.14, 0], ThighR: [-0.18, s * 0.15, 0], ArmL: [0, 0, 0.16] }), frame(1, {}),
    ]);
  }
  clip("Wave", 2.4, [
    frame(0, {}), frame(0.18, { ArmR: [-0.35, 0, -2.6], ForearmR: [-0.2, 0, -0.35] }),
    ...[0.30, 0.42, 0.54, 0.66, 0.78].map((t, i) => frame(t, { ArmR: [-0.35, 0, -2.6], ForearmR: [-0.2, 0, i % 2 ? 0.38 : -0.5], Head: [0, -0.15, 0] })),
    frame(1, {}),
  ]);
  clip("Sit", 2, [frame(0, {
    HipsY: 0.51, ThighL: [-1.35, 0, 0], ThighR: [-1.35, 0, 0],
    ShinL: [1.45, 0, 0], ShinR: [1.45, 0, 0], FootL: [-0.12, 0, 0], FootR: [-0.12, 0, 0],
    Chest: [0.10, 0, 0], ArmL: [-0.27, 0, 0.1], ArmR: [-0.27, 0, -0.1],
  }), frame(1, {
    HipsY: 0.51, ThighL: [-1.35, 0, 0], ThighR: [-1.35, 0, 0],
    ShinL: [1.45, 0, 0], ShinR: [1.45, 0, 0], FootL: [-0.12, 0, 0], FootR: [-0.12, 0, 0],
    Chest: [0.10, 0, 0], ArmL: [-0.27, 0, 0.1], ArmR: [-0.27, 0, -0.1],
  })]);
  const embrace = { ArmL: [-1.28, 0, -0.40], ArmR: [-1.28, 0, 0.40], ForearmL: [-0.45, 0, 0], ForearmR: [-0.45, 0, 0], Head: [0, 0.16, 0] };
  clip("Hug", 2.6, [frame(0, {}), frame(0.25, embrace), frame(0.72, embrace), frame(1, {})]);
  clip("Dance", 3.2, Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, a = Math.sin(t * Math.PI * 4), b = Math.cos(t * Math.PI * 4);
    return frame(t, {
      HipsY: 0.94 - Math.abs(a) * 0.035, Hips: [0, a * 0.13, a * 0.09],
      Chest: [0.05, -a * 0.2, -a * 0.13], Head: [0, a * 0.16, 0],
      ThighL: [a * 0.22, 0, 0.08], ThighR: [-a * 0.22, 0, -0.08],
      ArmL: [-0.3 - b * 0.22, 0, 0.7 + a * 0.48], ArmR: [-0.3 + b * 0.22, 0, -0.7 + a * 0.48],
      ForearmL: [-0.4, 0, 0], ForearmR: [-0.4, 0, 0],
    });
  }));
  return clips;
}

for (const kind of ["adrian", "mira"]) {
  const { scene, animations } = makeCharacter(kind);
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations, onlyVisible: false });
  await writeFile(new URL(kind + ".glb", output), Buffer.from(glb));
  console.log("Wrote " + kind + ".glb (" + Math.round(glb.byteLength / 1024) + " KiB)");
}
