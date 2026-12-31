import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { CHARACTER_IDS, CLIP_NAMES, type Appearance, type CharacterId } from "./types";

export type CharacterAsset = { scene: THREE.Group; clips: THREE.AnimationClip[] };
export type CharacterAssets = Record<CharacterId, CharacterAsset>;

export async function loadCharacterAssets(onProgress: (fraction: number) => void, signal: AbortSignal): Promise<CharacterAssets> {
  const loaded: Partial<CharacterAssets> = {};
  const loader = new GLTFLoader();
  try {
    for (const [index, id] of CHARACTER_IDS.entries()) {
      const response = await fetch(`/characters/${id}.glb`, { signal });
      if (!response.ok) throw new Error(`Could not load ${id}`);
      const total = Number(response.headers.get("content-length")) || 0;
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          size += value.byteLength;
          onProgress((index + (total ? Math.min(1, size / total) : 0)) / CHARACTER_IDS.length);
        }
      } else {
        const value = new Uint8Array(await response.arrayBuffer());
        chunks.push(value);
        size = value.byteLength;
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const gltf = await loader.parseAsync(bytes.buffer, "/characters/");
      const missing = CLIP_NAMES.filter((name) => !gltf.animations.some((clip) => clip.name === name));
      loaded[id] = { scene: gltf.scene, clips: gltf.animations };
      if (missing.length) throw new Error(`${id} is missing clips: ${missing.join(", ")}`);
      onProgress((index + 1) / CHARACTER_IDS.length);
    }
    return loaded as CharacterAssets;
  } catch (error) {
    for (const asset of Object.values(loaded)) disposeAsset(asset);
    throw error;
  }
}

function disposeAsset(asset: CharacterAsset) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  asset.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  });
  textures.forEach((texture) => texture.dispose());
}

export function disposeCharacterAssets(assets: CharacterAssets) {
  for (const asset of Object.values(assets)) disposeAsset(asset);
}

/** Skeletons and materials are unique per actor. Geometry remains shared. */
export function createCharacterInstance(asset: CharacterAsset) {
  const scene = clone(asset.scene);
  const materials = new Map<THREE.Material, THREE.MeshLambertMaterial>();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const source = Array.isArray(object.material) ? object.material : [object.material];
    const converted = source.map((material) => {
      let result = materials.get(material);
      if (!result) {
        const color = material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial
          ? material.color.clone() : new THREE.Color("white");
        const surface = material as THREE.MeshStandardMaterial;
        result = new THREE.MeshLambertMaterial({
          color, side: material.side, map: surface.map ?? null, normalMap: surface.normalMap ?? null,
          alphaMap: surface.alphaMap ?? null, alphaTest: material.alphaTest,
          transparent: material.transparent, opacity: material.opacity, vertexColors: material.vertexColors,
        });
        result.name = material.name;
        materials.set(material, result);
      }
      return result;
    });
    object.material = Array.isArray(object.material) ? converted : converted[0]!;
    if (object instanceof THREE.SkinnedMesh) object.frustumCulled = false;
  });
  return {
    scene,
    dispose() { materials.forEach((material) => material.dispose()); },
  };
}

export function applyAppearance(scene: THREE.Object3D, appearance: Appearance) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object.name.startsWith("Hair_")) object.visible = object.name === "Hair_Base" || object.name === "Hair_" + appearance.hair;
    if (object.name.startsWith("Outfit_")) object.visible = object.name === "Outfit_Base" || object.name === "Outfit_" + appearance.outfit;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!(material instanceof THREE.MeshLambertMaterial)) continue;
      const color = material.name === "Hair" ? appearance.hairColor
        : material.name === "Outfit" ? appearance.outfitColor
        : material.name === "Accent" ? appearance.accentColor
        : material.name === "Skin" ? appearance.skinColor : null;
      if (color) material.color.set(color);
    }
  });
}
