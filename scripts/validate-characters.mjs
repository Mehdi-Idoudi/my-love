import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnimationMixer, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const required = ["Idle", "Walk", "Run", "TurnLeft", "TurnRight", "Wave", "Sit", "Hug", "Dance"];
for (const id of ["adrian", "mira"]) {
  const bytes = await readFile(new URL(`../public/characters/${id}.glb`, import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene, animations } = await new GLTFLoader().parseAsync(buffer, "");
  const meshes = [];
  const names = new Set();
  scene.traverse((object) => {
    names.add(object.name);
    if (object instanceof SkinnedMesh) meshes.push(object);
  });
  assert.ok(meshes.length > 0, `${id} has no skinned meshes`);
  assert.ok(meshes.every((mesh) => mesh.skeleton.bones.length >= 15), `${id} has an incomplete skeleton`);
  for (const name of ["Hair_Base", "Hair_Crop", "Hair_Sweep", "Hair_Long", "Outfit_Base", "Outfit_Coat", "Outfit_Jacket"]) {
    assert.ok(names.has(name), `${id} is missing ${name}`);
  }
  for (const name of required) {
    const clip = animations.find((animation) => animation.name === name);
    assert.ok(clip && clip.duration > 0 && clip.tracks.length > 0, `${id} has no usable ${name} clip`);
    const mixer = new AnimationMixer(scene);
    mixer.clipAction(clip).play();
    mixer.update(clip.duration * 0.31);
    mixer.update(clip.duration * 0.23);
    scene.updateMatrixWorld(true);
    assert.ok(meshes.every((mesh) => mesh.matrixWorld.elements.every(Number.isFinite)));
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
  }
  console.log(`${id}: ${meshes.length} skinned meshes, ${required.length} clips, ${Math.round(bytes.length / 1024)} KiB`);
}
