"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { buildCityModel } from "@/lib/city/model";
import type { CityWorld } from "@/lib/city/world";
import { cameraClearance, orbitCamera, zoomCamera } from "@/lib/city/camera";
import { advanceOnline } from "@/lib/networking/game-link";
import { nearbyInteraction, stepRuntime, type CityRuntime, type Interaction } from "@/lib/city/runtime";
import { CharacterModel } from "./character-model";
import type { CharacterAssets } from "@/lib/characters/assets";
import { CHARACTER_IDS, type Appearance, type CharacterId } from "@/lib/characters/types";
import { diningContext, type DiningContext, type RestaurantView } from "@/lib/city/restaurant";
import { DESTINATIONS, destinationAt, locationContext, type LocationContext } from "@/lib/locations";
import type { ChatMessage } from "@/lib/networking/chat";

const RestaurantInterior = lazy(() => import("./restaurant-interior"));
const DestinationScene = lazy(() => import("./destination-scene"));

type SceneProps = {
  bubbles?: Partial<Record<CharacterId, ChatMessage>>;
  world: CityWorld;
  atlas: THREE.Texture;
  characters: CharacterAssets;
  appearances: Record<CharacterId, Appearance>;
  runtime: CityRuntime;
  marker: RefObject<SVGGElement | null>;
  partnerMarker: RefObject<SVGGElement | null>;
  onStats: (text: string) => void;
  onReady: () => void;
  onError: () => void;
  onInteraction: (value: Interaction | null) => void;
  online?: boolean;
  onPhoto?: (blob: Blob) => void;
  restaurant: RestaurantView;
  onDiningContext: (context: DiningContext) => void;
  onLocationContext: (context: LocationContext) => void;
};

function Sky() {
  const sky = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => { sky.current?.position.copy(camera.position); }, -2);
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color("#ead8bd") },
      zenith: { value: new THREE.Color("#73a9cb") },
      sunColor: { value: new THREE.Color("#fff1ce") },
    },
    vertexShader: `
      varying vec3 worldPosition;
      void main() {
        worldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPosition, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 sunColor;
      varying vec3 worldPosition;
      void main() {
        vec3 direction = normalize(worldPosition - cameraPosition);
        float height = smoothstep(-0.08, 0.46, direction.y);
        vec3 color = mix(horizon, zenith, height);
        float sun = dot(direction, normalize(vec3(-0.42, 0.30, -0.86)));
        color = mix(color, sunColor, 0.32 * pow(max(sun, 0.0), 24.0));
        color = mix(color, sunColor, smoothstep(0.9993, 0.9997, sun));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh ref={sky} material={material} renderOrder={-100}><sphereGeometry args={[140, 32, 16]} /></mesh>;
}

function WorldModel({ world, atlas }: { world: CityWorld; atlas: THREE.Texture }) {
  const model = useMemo(() => buildCityModel(world, atlas), [world, atlas]);
  useEffect(() => () => model.dispose(), [model]);
  return <primitive object={model.group} />;
}

// Small ambient butterflies share one draw call and never affect simulation.
function Butterflies() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (!mesh.current) return;
    const colors = ["#f3bf78", "#e69aaa", "#d5c4ef"];
    for (let i = 0; i < 16; i++) mesh.current.setColorAt(i, new THREE.Color(colors[Math.floor(i / 2) % 3]));
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < 8; i++) {
      const a = t * (0.22 + i * 0.015) + i * 2.4;
      const x = Math.cos(a) * (3.8 + i * 0.48);
      const z = -2 + Math.sin(a) * (4 + i * 0.55);
      const y = 1.2 + (i % 3) * 0.4 + Math.sin(t * 2 + i) * 0.22;
      for (let side = 0; side < 2; side++) {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, -a, (side ? 1 : -1) * (0.65 + Math.sin(t * 16 + i) * 0.55));
        dummy.scale.set(side ? 1 : -1, 1, 1);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.frustumCulled = false;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, 16]}>
    <circleGeometry args={[0.085, 5, -Math.PI / 2, Math.PI]} />
    <meshBasicMaterial side={THREE.DoubleSide} />
  </instancedMesh>;
}

function FountainPetals() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (!mesh.current) return;
    const colors = ["#edafaa", "#f0d3b0", "#dba0b4", "#f4e0bc"];
    for (let i = 0; i < 12; i++) mesh.current.setColorAt(i, new THREE.Color(colors[i % colors.length]!));
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    for (let i = 0; i < 12; i++) {
      const t = clock.elapsedTime * (0.19 + (i % 4) * 0.025) + i * 0.51;
      const radius = 1.65 + (i % 5) * 0.38;
      dummy.position.set(Math.sin(t) * radius, 0.75 + (i % 4) * 0.025 + Math.sin(t * 1.8) * 0.025, -2 + Math.cos(t) * radius);
      dummy.rotation.set(-Math.PI / 2, t, Math.sin(t * 2 + i) * 0.5);
      dummy.scale.setScalar(0.7 + (i % 3) * 0.12);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, 12]}>
    <circleGeometry args={[0.11, 6]} />
    <meshBasicMaterial side={THREE.DoubleSide} transparent opacity={0.86} depthWrite={false} />
  </instancedMesh>;
}

function Controller({ world, runtime, marker, partnerMarker, onStats, onReady, onError, onInteraction, online, onDiningContext, onLocationContext }: SceneProps) {
  const { camera, gl, scene, setDpr } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const first = useRef(true);
  const performance = useRef({ seconds: 0, frames: 0 });
  const mapClock = useRef(0);
  const interactionClock = useRef(0);
  const interactionKey = useRef("");
  const diningKey = useRef("");
  const locationKey = useRef("");

  useEffect(() => {
    const canvas = gl.domElement;
    let pointer: number | null = null;
    let lastX = 0, lastY = 0;
    function down(event: PointerEvent) {
      if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
      pointer = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    }
    function move(event: PointerEvent) {
      if (pointer !== event.pointerId) return;
      orbitCamera(runtime, event.clientX - lastX, event.clientY - lastY);
      lastX = event.clientX;
      lastY = event.clientY;
    }
    function up(event: PointerEvent) { if (pointer === event.pointerId) pointer = null; }
    function wheel(event: WheelEvent) {
      event.preventDefault();
      runtime.distance = zoomCamera(runtime.distance, event.deltaY);
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("lostpointercapture", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    canvas.addEventListener("webglcontextlost", onError);
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      const compile = typeof gl.compileAsync === "function" ? gl.compileAsync(scene, camera) : Promise.resolve(gl.compile(scene, camera));
      void compile.catch(() => { gl.compile(scene, camera); }).then(() => { if (!cancelled) onReady(); });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("webglcontextlost", onError);
    };
  }, [gl, scene, camera, runtime, onReady, onError]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (online) advanceOnline(runtime, world, dt);
    else stepRuntime(runtime, world, dt);
    interactionClock.current += dt;
    if (interactionClock.current >= 0.12) {
      interactionClock.current = 0;
      const value = runtime.pair ? null : nearbyInteraction(runtime, world);
      const key = value ? value.kind + ":" + value.id : "";
      if (key !== interactionKey.current) { interactionKey.current = key; onInteraction(value); }
      const dining = diningContext(runtime.x, runtime.z, runtime.seated);
      const dk = JSON.stringify(dining);
      if (dk !== diningKey.current) { diningKey.current = dk; onDiningContext(dining); }
      const location = locationContext(DESTINATIONS, runtime.x, runtime.z);
      const lk = JSON.stringify(location);
      if (lk !== locationKey.current) { locationKey.current = lk; onLocationContext(location); }
    }
    const smoothing = 1 - Math.exp(-dt * 15);
    const pose = online ? runtime.renderPose ?? runtime : runtime;
    const sx = Math.sin(runtime.yaw), cz = Math.cos(runtime.yaw);
    const horizontal = Math.cos(runtime.pitch);
    const inCafé = Math.abs(runtime.x) < 6.5 && runtime.z < -28 && runtime.z > -35.8;
    const distance = inCafé ? Math.min(runtime.distance, 4.2) : runtime.distance;
    const cameraY = pose.y + 1.5 + Math.sin(runtime.pitch) * distance;
    desired.set(pose.x + sx * horizontal * distance, inCafé ? Math.min(cameraY, 3.35) : cameraY, pose.z + cz * horizontal * distance);
    const selfie = runtime.pair?.kind === "selfie" && runtime.pair.phase === "active";
    const initiator = runtime.pair?.initiator === runtime.active ? runtime : runtime.partner;
    if (selfie) {
      const cx = (pose.x + runtime.partner.x) / 2, cz = (pose.z + runtime.partner.z) / 2;
      desired.set(cx + Math.sin(initiator.heading) * 2.5, pose.y + 1.95, cz + Math.cos(initiator.heading) * 2.5);
    }
    if (first.current) { camera.position.copy(desired); first.current = false; }
    else camera.position.lerp(desired, smoothing);
    // Resolve after smoothing too, so the camera cannot cut through corners.
    const clear = cameraClearance(runtime.x, runtime.z, camera.position.x, camera.position.z, world.colliders, runtime.y + 1.5, camera.position.y);
    camera.position.set(clear.x, camera.position.y, clear.z);
    target.set(pose.x - sx * 4, pose.y + 1.9, pose.z - cz * 4);
    if (selfie) target.set((pose.x + runtime.partner.x) / 2, pose.y + 1.55, (pose.z + runtime.partner.z) / 2);
    camera.lookAt(target);
    mapClock.current += delta;
    if (mapClock.current > 0.1 && marker.current) {
      function mapPoint(x: number, z: number) {
        const d = destinationAt(DESTINATIONS, runtime.x, runtime.z);
        return d ? [(x - d.x + 18) * 120 / 36, (z - d.z + 16) * 144 / 32] : [(x + 30) * 2, (z + 36) * 2];
      }
      const [mx, mz] = mapPoint(runtime.x, runtime.z);
      marker.current.setAttribute("transform", `translate(${mx} ${mz}) rotate(${180 - runtime.heading * 180 / Math.PI})`);
      if (partnerMarker.current) {
        const [px, pz] = mapPoint(runtime.partner.x, runtime.partner.z);
        const here = destinationAt(DESTINATIONS, runtime.x, runtime.z);
        const there = destinationAt(DESTINATIONS, runtime.partner.x, runtime.partner.z);
        partnerMarker.current.setAttribute("visibility", runtime.partnerPresent && here?.id === there?.id ? "visible" : "hidden");
        partnerMarker.current.setAttribute("transform", `translate(${px} ${pz})`);
      }
      mapClock.current = 0;
    }
    if (delta < 0.2) {
      performance.current.seconds += delta;
      performance.current.frames++;
      if (performance.current.seconds > 3) {
        const fps = performance.current.frames / performance.current.seconds;
        onStats(`${Math.round(fps)} fps · ${gl.info.render.calls} draw calls · ${Math.round(gl.info.render.triangles / 1000)}k triangles`);
        const current = gl.getPixelRatio();
        if (fps < 38 && current > 1) setDpr(1);
        else if (fps > 55 && current < Math.min(window.devicePixelRatio, 1.5)) setDpr(Math.min(window.devicePixelRatio, 1.5));
        performance.current = { seconds: 0, frames: 0 };
      }
    }
  }, -1);
  return null;
}

function DestinationZone({ runtime }: { runtime: CityRuntime }) {
  const [id, setId] = useState<ReturnType<typeof destinationAt>>(null);
  const current = useRef<ReturnType<typeof destinationAt>>(null);
  useFrame(() => {
    const next = destinationAt(DESTINATIONS, runtime.x, runtime.z);
    if (next !== current.current) { current.current = next; setId(next); }
  });
  return id ? <Suspense fallback={null}><DestinationScene id={id.id} /></Suspense> : null;
}

function RestaurantZone({ runtime, restaurant }: { runtime: CityRuntime; restaurant: RestaurantView }) {
  const [near, setNear] = useState(false);
  const current = useRef(false);
  useFrame(() => {
    const next = Math.hypot(runtime.x, runtime.z + 32) < 18;
    if (next !== current.current) { current.current = next; setNear(next); }
  });
  return near ? <Suspense fallback={null}><RestaurantInterior orders={restaurant.orders} /></Suspense> : null;
}

function SelfieCapture({ runtime, onPhoto }: { runtime: CityRuntime; onPhoto: (blob: Blob) => void }) {
  const captured = useRef(-1);
  useFrame(({ gl, scene, camera }) => {
    gl.render(scene, camera);
    const pair = runtime.pair;
    if (pair?.kind === "selfie" && pair.phase === "active" && pair.elapsed >= 2.5 && captured.current !== pair.version) {
      captured.current = pair.version;
      gl.domElement.toBlob((blob) => { if (blob) onPhoto(blob); }, "image/png");
    }
  }, 1);
  return null;
}

export function CityScene(props: SceneProps) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 3.3, 24.5], fov: 58, near: 0.1, far: 260 }}
      gl={{ antialias: typeof window !== "undefined" && !window.matchMedia("(pointer: coarse)").matches, powerPreference: "high-performance" }} fallback={<div className="city-webgl-fallback">WebGL is unavailable on this device.</div>}>
      <color attach="background" args={["#dfcbb1"]} />
      <fog attach="fog" args={["#dfcbb1", 52, 110]} />
      <Sky />
      <hemisphereLight args={["#e6f3ff", "#c4a78d", 1.35]} />
      <directionalLight position={[-22, 35, -25]} color="#ffe1a8" intensity={2.55} />
      <directionalLight position={[20, 15, 25]} color="#d6e9ff" intensity={0.42} />
      <WorldModel world={props.world} atlas={props.atlas} />
      <Butterflies />
      <FountainPetals />
      <RestaurantZone runtime={props.runtime} restaurant={props.restaurant} />
      <DestinationZone runtime={props.runtime} />
      <Controller {...props} />
      {CHARACTER_IDS.map((id) => <CharacterModel key={id} id={id} asset={props.characters[id]} appearance={props.appearances[id]} runtime={props.runtime} bubble={props.bubbles?.[id]} />)}
      {props.online && props.onPhoto && <SelfieCapture runtime={props.runtime} onPhoto={props.onPhoto} />}
    </Canvas>
  );
}

