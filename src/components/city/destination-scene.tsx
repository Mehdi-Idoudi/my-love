"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { DESTINATIONS, type Destination } from "@/lib/locations";
import { WHEEL } from "@/lib/locations/activity";
import { activityClock } from "@/lib/networking/session";
import type { Shape } from "@/lib/city/world";

function StaticLocation({ d }: { d: Destination }) {
  const model = useMemo(() => {
    const geo: Record<Shape, THREE.BufferGeometry> = {
      box: new THREE.BoxGeometry(1, 1, 1), cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
      cone: new THREE.ConeGeometry(0.5, 1, 10), crown: new THREE.IcosahedronGeometry(0.5, 1),
      roof: new THREE.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4), arch: new THREE.PlaneGeometry(1, 1),
    };
    const material = new THREE.MeshLambertMaterial({ flatShading: true });
    const group = new THREE.Group(), dummy = new THREE.Object3D(), color = new THREE.Color();
    for (const shape of Object.keys(geo) as Shape[]) {
      const items = d.batches[shape];
      if (!items.length) continue;
      const mesh = new THREE.InstancedMesh(geo[shape], material, items.length);
      items.forEach((item, i) => {
        dummy.position.set(...item.position); dummy.rotation.set(...item.rotation); dummy.scale.set(...item.scale);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, color.set(item.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
    }
    return { group, dispose() {
      Object.values(geo).forEach((g) => g.dispose()); material.dispose();
      group.children.forEach((m) => (m as THREE.InstancedMesh).dispose());
    } };
  }, [d]);
  useEffect(() => () => model.dispose(), [model]);
  return <primitive object={model.group} />;
}

function ArrivalSign({ d }: { d: Destination }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 128;
    const c = canvas.getContext("2d");
    if (c) {
      c.fillStyle = "#526b58"; c.fillRect(0, 0, 512, 128);
      c.strokeStyle = "#c8b183"; c.lineWidth = 3; c.strokeRect(9, 9, 494, 110);
      c.fillStyle = "#f0dfb9"; c.textAlign = "center"; c.textBaseline = "middle";
      c.font = "36px Georgia"; c.fillText(d.name, 256, 65, 470);
    }
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }, [d.name]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={[d.x + 3.4, 1.8, 11.1]}><planeGeometry args={[2.8, 0.7]} />
    <meshBasicMaterial map={texture} toneMapped={false} /></mesh>;
}

function GardenLife({ x }: { x: number }) {
  const ducks = useRef<THREE.Group>(null);
  const jets = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ducks.current) ducks.current.children.forEach((duck, i) => {
      const a = clock.elapsedTime * 0.18 + i * Math.PI * 2 / 3;
      duck.position.set(x + Math.sin(a) * 1.75, 0.69, -3 + Math.cos(a) * 1.75);
      duck.rotation.y = a + Math.PI / 2;
    });
    if (jets.current) jets.current.visible = activityClock().fountain;
  });
  return <>
    <group ref={ducks}>{[0, 1, 2].map((i) => <group key={i}>
      <mesh scale={[0.25, 0.14, 0.4]}><sphereGeometry args={[1, 8, 6]} /><meshLambertMaterial color="#a58b61" /></mesh>
      <mesh position={[0, 0.13, 0.24]} scale={0.13}><sphereGeometry args={[1, 8, 6]} /><meshLambertMaterial color="#587461" /></mesh>
      <mesh position={[0, 0.12, 0.37]} scale={[0.09, 0.045, 0.13]}><boxGeometry /><meshLambertMaterial color="#d2a15a" /></mesh>
    </group>)}</group>
    <group ref={jets} position={[x, 0, -3]}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = i * Math.PI / 4;
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 2.2, 0),
          new THREE.Vector3(Math.sin(a) * 1.1, 2.8, Math.cos(a) * 1.1), new THREE.Vector3(Math.sin(a) * 2.1, 0.65, Math.cos(a) * 2.1));
        return <mesh key={i}><tubeGeometry args={[curve, 8, 0.025, 4, false]} /><meshBasicMaterial color="#a4cfca" transparent opacity={0.8} /></mesh>;
      })}
    </group>
  </>;
}

function Sunset({ x }: { x: number }) {
  const ripples = useMemo(() => {
    const points: number[] = [];
    for (let z = -39; z < -16; z += 1.1) for (let sx = -28; sx < 28; sx += 3.2) {
      const dx = sx + Math.sin(z * 3 + sx) * 0.6;
      points.push(dx, -0.075, z, dx + 0.8 + Math.cos(sx) * 0.35, -0.075, z);
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  }, []);
  useEffect(() => () => ripples.dispose(), [ripples]);
  return <group position={[x, 0, 0]}>
    <mesh position={[0, -0.1, -32]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[110, 52]} /><meshLambertMaterial color="#709b9b" />
    </mesh>
    <mesh position={[0, 5.5, -43]}><sphereGeometry args={[4, 24, 12]} /><meshBasicMaterial color="#ffd193" fog={false} /></mesh>
    <lineSegments geometry={ripples}><lineBasicMaterial color="#c2b994" transparent opacity={0.58} /></lineSegments>
    {[-22, 21].map((sx) => <mesh key={sx} position={[sx, 0.4, -38]} scale={[16, 3, 7]}>
      <icosahedronGeometry args={[1, 1]} /><meshLambertMaterial color="#837e71" flatShading />
    </mesh>)}
  </group>;
}

function CinemaLight({ x }: { x: number }) {
  return <>
    <ambientLight color="#efbf91" intensity={0.65} />
    <pointLight position={[x - 10, 3.6, -4]} color="#ffd298" intensity={32} distance={19} decay={2} />
    <pointLight position={[x + 10, 3.6, 7]} color="#ffd298" intensity={32} distance={19} decay={2} />
  </>;
}

function paintScreen(texture: { ctx: CanvasRenderingContext2D | null; tex: THREE.CanvasTexture }, a: ReturnType<typeof activityClock>) {
    const c = texture.ctx; if (!c) return;
    const t = a.movieTime;
    const gradient = c.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, a.movie === "rail" ? "#465675" : "#b08783");
    gradient.addColorStop(0.65, "#eac48e"); gradient.addColorStop(1, "#768a7b");
    c.fillStyle = gradient; c.fillRect(0, 0, 512, 256);
    if (a.movie) {
      c.fillStyle = "#ffe4ab"; c.beginPath(); c.arc(380 - t * 2, 76 + t, 22, 0, Math.PI * 2); c.fill();
      for (let layer = 0; layer < 3; layer++) {
        c.fillStyle = ["#a68c80", "#78867b", "#4c695e"][layer]!;
        c.beginPath(); c.moveTo(0, 256);
        for (let px = 0; px <= 520; px += 8) c.lineTo(px, 120 + layer * 27 + Math.sin(px * 0.024 + t * (layer + 1) * 0.12) * (23 - layer * 4));
        c.lineTo(512, 256); c.fill();
      }
      if (a.movie === "rail") {
        c.fillStyle = "#433f40"; c.fillRect((t * 12) % 580 - 70, 187, 70, 18);
      } else if (a.movie === "lagoon") {
        c.fillStyle = "#e6d4ae"; c.beginPath(); c.moveTo(80 + t * 6, 192); c.lineTo(98 + t * 6, 164); c.lineTo(100 + t * 6, 192); c.fill();
      } else {
        for (let i = 0; i < 18; i++) {
          c.fillStyle = i % 2 ? "#d6988c" : "#e8b96c"; c.beginPath();
          c.arc(15 + i * 29, 205 + Math.sin(t + i) * 8, 5, 0, Math.PI * 2); c.fill();
        }
      }
    } else {
      c.fillStyle = "#34332e"; c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#dcc397"; c.textAlign = "center"; c.font = "24px Georgia"; c.fillText("Cinéma Lumière", 256, 135);
    }
    texture.tex.needsUpdate = true;
}

function Screening({ x }: { x: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    return { ctx: canvas.getContext("2d"), tex };
  }, []);
  const last = useRef("");
  useEffect(() => () => texture.tex.dispose(), [texture]);
  useFrame(() => {
    const a = activityClock(), frame = a.movie + ":" + Math.floor(a.movieTime * 12);
    if (last.current === frame) return;
    last.current = frame;
    paintScreen(texture, a);
  });
  return <mesh position={[x, 3.05, -13.95]}><planeGeometry args={[15.2, 4]} /><meshBasicMaterial map={texture.tex} toneMapped={false} /></mesh>;
}

function FerrisWheel({ x }: { x: number }) {
  const wheel = useRef<THREE.Group>(null);
  const gondolas = useRef<THREE.Group>(null);
  const spokes = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      points.push(0, 0, 0, Math.sin(a) * 5, -Math.cos(a) * 5, 0);
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  }, []);
  const bulbs = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i < 40; i++) {
      const a = i * Math.PI * 2 / 40;
      points.push(Math.sin(a) * 5, Math.cos(a) * 5, 0.12);
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  }, []);
  useEffect(() => () => spokes.dispose(), [spokes]);
  useEffect(() => () => bulbs.dispose(), [bulbs]);
  useFrame(() => {
    const a = activityClock();
    const angle = a.wheelPhase === "riding" ? Math.PI * 2 * Math.min(1, a.wheelTime / WHEEL.duration) : 0;
    if (wheel.current) wheel.current.rotation.z = angle;
    gondolas.current?.children.forEach((g, i) => {
      const t = angle + i * Math.PI / 4;
      g.position.set(Math.sin(t) * 5, WHEEL.centerY - Math.cos(t) * 5, WHEEL.z);
    });
  });
  return <group position={[x, 0, 0]}>
    {[-3.6, 3.6].map((sx) => <mesh key={sx} position={[sx / 2, 3.1, WHEEL.z - 0.35]} rotation={[0, 0, sx < 0 ? -0.53 : 0.53]}>
      <boxGeometry args={[0.22, 7.2, 0.25]} /><meshLambertMaterial color="#865a45" />
    </mesh>)}
    <group ref={wheel} position={[0, WHEEL.centerY, WHEEL.z]}>
      <mesh><torusGeometry args={[5, 0.11, 6, 48]} /><meshLambertMaterial color="#b58d50" /></mesh>
      <mesh><torusGeometry args={[4.65, 0.045, 5, 48]} /><meshLambertMaterial color="#976a4e" /></mesh>
      <lineSegments geometry={spokes}><lineBasicMaterial color="#e0c18a" /></lineSegments>
      <points geometry={bulbs}><pointsMaterial color="#ffe2a3" size={0.18} sizeAttenuation /></points>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.38, 0.38, 0.65, 12]} /><meshLambertMaterial color="#b58d50" /></mesh>
    </group>
    <group ref={gondolas}>{Array.from({ length: 8 }, (_, i) => <group key={i}>
      <mesh position={[0, 0.35, 0]}><boxGeometry args={[1.65, 0.14, 0.85]} /><meshLambertMaterial color={i % 2 ? "#759185" : "#a56b55"} /></mesh>
      <mesh position={[0, 0.63, -0.35]}><boxGeometry args={[1.65, 0.55, 0.12]} /><meshLambertMaterial color="#8e634d" /></mesh>
      <mesh position={[0, 0.75, 0]}><cylinderGeometry args={[0.045, 0.045, 0.6, 6]} /><meshLambertMaterial color="#b58d50" /></mesh>
    </group>)}</group>
  </group>;
}

export default function DestinationScene({ id }: { id: Destination["id"] }) {
  const d = DESTINATIONS.find((item) => item.id === id)!;
  return <>
    <StaticLocation d={d} />
    <ArrivalSign d={d} />
    <mesh position={[d.x, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[100, 100]} /><meshLambertMaterial color={id === "beach" ? "#789b98" : "#85916b"} />
    </mesh>
    {id === "park" && <GardenLife x={d.x} />}
    {id === "beach" && <Sunset x={d.x} />}
    {id === "cinema" && <Screening x={d.x} />}
    {id === "cinema" && <CinemaLight x={d.x} />}
    {id === "fair" && <FerrisWheel x={d.x} />}
  </>;
}
