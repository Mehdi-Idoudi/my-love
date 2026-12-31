import * as THREE from "three";
import type { CityWorld, Shape } from "./world";
import signLabels from "./sign-labels.json";

/** Load the compressed atlas and report actual downloaded bytes when available. */
export async function loadCityAtlas(onProgress: (fraction: number) => void, signal: AbortSignal) {
  const response = await fetch("/city/storefront-atlas.webp", { signal });
  if (!response.ok) throw new Error("Could not load the storefront atlas");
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
      if (total) onProgress(Math.min(1, size / total));
    }
  } else {
    const bytes = new Uint8Array(await response.arrayBuffer());
    chunks.push(bytes);
    size = bytes.byteLength;
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "image/webp" }));
  try {
    const texture = await new THREE.TextureLoader().loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 2;
    onProgress(1);
    return texture;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function roofGeometry() {
  const a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5];
  const c = [0.5, 0, 0.5], d = [-0.5, 0, 0.5];
  const e = [-0.5, 1, 0], f = [0.5, 1, 0];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    ...a, ...e, ...f, ...a, ...f, ...b,
    ...d, ...c, ...f, ...d, ...f, ...e,
    ...a, ...d, ...e, ...b, ...f, ...c,
  ], 3));
  geometry.computeVertexNormals();
  return geometry;
}

function archGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.16);
  shape.quadraticCurveTo(0.5, 0.5, 0, 0.5);
  shape.quadraticCurveTo(-0.5, 0.5, -0.5, 0.16);
  shape.closePath();
  return new THREE.ShapeGeometry(shape, 8);
}

function makeSigns(world: CityWorld, texture: THREE.Texture) {
  const labels = signLabels;
  const cellW = 256, cellH = 64;
  const positions: number[] = [], uvs: number[] = [], normals: number[] = [];
  for (const sign of world.signs) {
    const index = labels.indexOf(sign.label);
    const u0 = ((index % 4) * cellW + 1) / 1024;
    const u1 = ((index % 4 + 1) * cellW - 1) / 1024;
    const v1 = 1 - (Math.floor(index / 4) * cellH + 1) / 256;
    const v0 = 1 - ((Math.floor(index / 4) + 1) * cellH - 1) / 256;
    const cos = Math.cos(sign.yaw), sin = Math.sin(sign.yaw);
    const corners = [
      [-sign.width / 2, -sign.height / 2, u0, v0],
      [sign.width / 2, -sign.height / 2, u1, v0],
      [sign.width / 2, sign.height / 2, u1, v1],
      [-sign.width / 2, sign.height / 2, u0, v1],
    ];
    for (const corner of [0, 1, 2, 0, 2, 3]) {
      const [x = 0, y = 0, u = 0, v = 0] = corners[corner]!;
      positions.push(sign.position[0] + x * cos, sign.position[1] + y, sign.position[2] - x * sin);
      uvs.push(u, v);
      normals.push(sin, 0, cos);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false });
  return { mesh: new THREE.Mesh(geometry, material) };
}

/** One draw call per shape, plus the storefront atlas and contact shadows. */
export function buildCityModel(world: CityWorld, atlas: THREE.Texture) {
  const geometries: Record<Shape, THREE.BufferGeometry> = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    cone: new THREE.ConeGeometry(0.5, 1, 8),
    crown: new THREE.IcosahedronGeometry(0.5, 1),
    roof: roofGeometry(),
    arch: archGeometry(),
  };
  const material = new THREE.MeshLambertMaterial({ flatShading: true });
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (const shape of Object.keys(geometries) as Shape[]) {
    const instances = world.batches[shape];
    const mesh = new THREE.InstancedMesh(geometries[shape], material, instances.length);
    instances.forEach((item, index) => {
      dummy.position.set(...item.position);
      dummy.rotation.set(...item.rotation, "YXZ");
      dummy.scale.set(...item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, color.set(item.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  const signs = makeSigns(world, atlas);
  group.add(signs.mesh);
  // Soft, baked-style contact shading, shared by every street prop.
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 64;
  const context = shadowCanvas.getContext("2d");
  if (!context) throw new Error("Canvas texture unavailable");
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(37, 32, 25, 0.85)");
  gradient.addColorStop(0.55, "rgba(37, 32, 25, 0.55)");
  gradient.addColorStop(1, "rgba(37, 32, 25, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  shadowTexture.colorSpace = THREE.SRGBColorSpace;
  const shadowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.65, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const shadows = new THREE.InstancedMesh(shadowGeometry, shadowMaterial, world.shadows.length);
  world.shadows.forEach((shadow, index) => {
    dummy.position.set(shadow.x, shadow.y, shadow.z);
    dummy.rotation.set(0, shadow.yaw, 0);
    dummy.scale.set(shadow.width, 1, shadow.depth);
    dummy.updateMatrix();
    shadows.setMatrixAt(index, dummy.matrix);
  });
  shadows.instanceMatrix.needsUpdate = true;
  shadows.renderOrder = 1;
  group.add(shadows);
  return {
    group,
    dispose() {
      for (const geometry of Object.values(geometries)) geometry.dispose();
      material.dispose();
      signs.mesh.geometry.dispose();
      signs.mesh.material.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      shadowTexture.dispose();
      group.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
      });
    },
  };
}
