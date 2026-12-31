"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { TABLES, type RestaurantView } from "@/lib/city/restaurant";

type Piece = { p: [number, number, number]; s: [number, number, number]; color: string; yaw: number };
type Kind = "box" | "round" | "sphere";

/** Interior geometry is loaded near the café and batched by primitive. */
function buildInterior(orders: RestaurantView["orders"]) {
  const pieces: Record<Kind, Piece[]> = { box: [], round: [], sphere: [] };
  function add(kind: Kind, p: Piece["p"], s: Piece["s"], color: string, yaw = 0) {
    pieces[kind].push({ p, s, color, yaw });
  }
  const box = (p: Piece["p"], s: Piece["s"], c: string, yaw = 0) => add("box", p, s, c, yaw);
  const round = (p: Piece["p"], s: Piece["s"], c: string) => add("round", p, s, c);
  const sphere = (p: Piece["p"], s: Piece["s"], c: string) => add("sphere", p, s, c);
  const wood = "#825034", dark = "#46372d", brass = "#b59151", cream = "#e3cfaa", green = "#355d50";
  // Inlaid floor and wall panelling.
  for (let x = -6; x <= 6; x++) for (let z = -35; z <= -29; z++) {
    box([x, 0.122, z], [0.98, 0.008, 0.98], (x + z) % 2 ? "#ad8969" : "#b5906e");
  }
  for (const x of [-6.47, 6.47]) {
    box([x, 0.77, -32], [0.08, 1.25, 7.7], green);
    box([x, 1.43, -32], [0.13, 0.09, 7.7], brass);
    for (let z = -35.4; z < -28.4; z += 0.75) box([x, 0.79, z], [0.12, 1.1, 0.055], wood);
  }
  box([0, 1.95, -35.75], [12.9, 3.7, 0.09], "#b99368");
  box([0, 3.91, -32], [13.1, 0.08, 7.8], "#d7bb8e");
  // Tall glazed windows on the street-facing wall.
  for (const x of [-4.15, 4.15]) {
    box([x, 0.72, -28.42], [4.1, 0.16, 0.38], wood);
    for (const dx of [-1.6, 1.6]) box([x + dx, 2.12, -28.46], [0.32, 2.65, 0.12], "#916244");
  }
  // Counter, brass rail, shelves and bottles.
  box([0, 0.65, -35.35], [6.2, 1.05, 0.86], green);
  box([0, 1.22, -35.35], [6.45, 0.15, 1], wood);
  box([0, 0.4, -34.88], [6.1, 0.07, 0.08], brass);
  for (let x = -2.9; x <= 3; x += 0.42) box([x, 0.78, -34.91], [0.045, 0.73, 0.07], brass);
  for (const y of [1.9, 2.65]) {
    box([0, y, -35.53], [5.8, 0.12, 0.44], wood);
    for (let n = 0; n < 12; n++) {
      const x = -2.65 + n * 0.48;
      round([x, y + 0.24, -35.51], [0.19, 0.37, 0.19], n % 2 ? green : "#a36d3f");
      round([x, y + 0.46, -35.51], [0.09, 0.15, 0.09], brass);
    }
  }
  // Pendant shades, ceiling mounts and wall sconces.
  for (const x of [-4, 0, 4]) {
    round([x, 3.68, -32], [0.045, 0.48, 0.045], dark);
    round([x, 3.43, -32], [0.68, 0.17, 0.68], brass);
    sphere([x, 3.31, -32], [0.34, 0.23, 0.34], "#ffe2a3");
  }
  for (const x of [-5.7, 5.7]) {
    box([x, 2.5, -35.6], [0.3, 0.6, 0.13], brass);
    sphere([x, 2.55, -35.43], [0.27, 0.46, 0.25], "#ffe2a3");
    round([x, 0.45, -34.8], [0.58, 0.63, 0.58], wood);
    for (let n = 0; n < 6; n++) {
      const a = n * Math.PI / 3;
      sphere([x + Math.cos(a) * 0.27, 0.98 + n % 2 * 0.16, -34.8 + Math.sin(a) * 0.27], [0.4, 0.5, 0.4], green);
    }
  }
  for (const table of TABLES) {
    const { x, z } = table;
    round([x, 0.23, z], [0.76, 0.18, 0.76], dark);
    round([x, 0.55, z], [0.17, 0.68, 0.17], brass);
    round([x, 0.94, z], [1.36, 0.14, 1.36], wood);
    round([x, 1.016, z], [1.28, 0.025, 1.28], "#d8bc91");
    for (const seat of table.seats) {
      const sin = Math.sin(seat.yaw), cos = Math.cos(seat.yaw);
      const local = (lx: number, y: number, lz: number): Piece["p"] =>
        [seat.x + lx * cos + lz * sin, y, seat.z - lx * sin + lz * cos];
      for (const lx of [-0.21, 0.21]) for (const lz of [-0.2, 0.2])
        box(local(lx, 0.35, lz), [0.075, 0.46, 0.075], wood, seat.yaw);
      box(local(0, 0.58, 0), [0.55, 0.12, 0.55], wood, seat.yaw);
      box(local(0, 0.66, 0), [0.49, 0.08, 0.49], green, seat.yaw);
      for (const lx of [-0.22, 0.22]) box(local(lx, 0.89, -0.23), [0.07, 0.7, 0.07], wood, seat.yaw);
      box(local(0, 1.17, -0.23), [0.51, 0.19, 0.08], green, seat.yaw);
    }
    round([x, 1.12, z + 0.32], [0.18, 0.2, 0.18], green);
    sphere([x, 1.29, z + 0.32], [0.18, 0.26, 0.18], "#b76b59");
    const order = orders.find((o) => o.table === table.id && o.phase === "served");
    if (order) for (const side of [-1, 1]) {
      const px = x + side * 0.4;
      round([px, 1.06, z - 0.09], [0.48, 0.045, 0.48], "#f3e5cb");
      if (order.dish === "risotto") {
        sphere([px, 1.13, z - 0.09], [0.32, 0.14, 0.32], "#c4a46c");
        for (let n = 0; n < 4; n++) sphere([px + Math.cos(n * 1.7) * 0.09, 1.2, z - 0.09 + Math.sin(n * 1.7) * 0.09], [0.07, 0.04, 0.07], "#926c45");
      } else if (order.dish === "gnocchi") {
        for (let n = 0; n < 7; n++) sphere([px + Math.cos(n * 2.4) * 0.1, 1.13, z - 0.09 + Math.sin(n * 2.4) * 0.1], [0.12, 0.1, 0.12], n % 2 ? "#d5ae76" : "#c87548");
      } else {
        box([px, 1.14, z - 0.09], [0.25, 0.11, 0.18], "#de916a", 0.2);
        for (const dz of [-0.05, 0, 0.05]) box([px, 1.199, z - 0.09 + dz], [0.21, 0.008, 0.015], "#edac82", 0.2);
      }
      sphere([px + side * 0.09, 1.19, z - 0.04], [0.08, 0.045, 0.08], green);
      box([px, 1.055, z - 0.37], [0.26, 0.018, 0.025], "#b5a589");
      const drink = order.drink === "coffee" ? "#79513c" : order.drink === "berry" ? "#a65269" : "#dfbc57";
      round([px, 1.16, z + 0.24], [0.15, 0.25, 0.15], drink);
      round([px, 1.035, z + 0.24], [0.2, 0.025, 0.2], cream);
    }
  }
  const group = new THREE.Group();
  const geometries = { box: new THREE.BoxGeometry(1, 1, 1), round: new THREE.CylinderGeometry(0.5, 0.5, 1, 12), sphere: new THREE.IcosahedronGeometry(0.5, 1) };
  const material = new THREE.MeshLambertMaterial({ flatShading: true });
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  for (const kind of Object.keys(pieces) as Kind[]) {
    const mesh = new THREE.InstancedMesh(geometries[kind], material, pieces[kind].length);
    pieces[kind].forEach((piece, index) => {
      dummy.position.set(...piece.p); dummy.scale.set(...piece.s); dummy.rotation.y = piece.yaw; dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix); mesh.setColorAt(index, color.set(piece.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }
  return { group, dispose() { Object.values(geometries).forEach((g) => g.dispose()); material.dispose(); group.children.forEach((m) => (m as THREE.InstancedMesh).dispose()); } };
}

export default function RestaurantInterior({ orders }: { orders: RestaurantView["orders"] }) {
  const model = useMemo(() => buildInterior(orders), [orders]);
  useEffect(() => () => model.dispose(), [model]);
  return <>
    <primitive object={model.group} />
    {[-4.15, 4.15].map((x) => <mesh key={x} position={[x, 1.98, -28]}>
      <planeGeometry args={[3.45, 2.6]} />
      <meshStandardMaterial color="#9ab9aa" transparent opacity={0.19} roughness={0.16} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>)}
    <pointLight position={[-3.5, 2.9, -32]} color="#ffd08a" intensity={14} distance={6} decay={2} />
    <pointLight position={[3.5, 2.9, -32]} color="#ffd08a" intensity={14} distance={6} decay={2} />
  </>;
}
