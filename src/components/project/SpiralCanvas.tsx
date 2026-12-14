"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Project } from "@/content/projects";
import { COASTER, buildObject, coaster, disposeObject, type BuiltObject } from "@/components/bench/build";
import { ObjectMeshes } from "@/components/bench/ObjectMeshes";
import { CREAM, INK, hullGeometry, outlineMaterial, releaseMaterials, toon } from "@/components/bench/toon";

/**
 * THE SPIRAL, the 3D part (/projects, wide screens). A cream jumper wire coils down the middle;
 * every project's object from the bench sits on its coaster at the end of a short branch, wound
 * around it. Scrolling turns the coil and lowers the camera, so each project comes round to the
 * front in turn; the LED on its coaster's corner lights in the project's own colour.
 * Same printed-sticker material as the bench (flat steps, ink edge): no glass, no gloss.
 *
 * `at.f` is a continuous project index (0 … n-1), written by Spiral.tsx, which then asks for a frame.
 */

export type At = { f: number };

/** Layout of the coil, in bench units (a coaster is 2.3 across). */
export const SPIRAL = {
  /** Height between two projects. */
  dy: 2.15,
  /** Angle between two projects around the wire (about 105°). */
  step: (Math.PI * 2) / 3.4,
  /** Radius of the wire's own coil, and of the coasters' centres. */
  wire: 0.42,
  ring: 3.05,
  /** Where the project in front comes to rest: a little left of dead centre, so the wire shows. */
  front: -0.22,
};

const angleOf = (i: number) => i * SPIRAL.step;
const NO_DIM = { value: 0 };
const LED_OFF = "#4A3A30";
/** On the coaster's front-left corner, sitting on its top. */
const LED_AT: [number, number, number] = [-0.98, 0.14, 0.98];

/** The wire and the branches: one merged geometry, one ink hull. */
function buildWire(n: number) {
  const top = SPIRAL.dy * 1.6;
  const bottom = -(n - 1) * SPIRAL.dy - SPIRAL.dy * 1.6;
  const pts: THREE.Vector3[] = [];
  const steps = 360;
  for (let k = 0; k <= steps; k++) {
    const y = top + ((bottom - top) * k) / steps;
    const a = (-y / SPIRAL.dy) * SPIRAL.step;
    pts.push(new THREE.Vector3(Math.sin(a) * SPIRAL.wire, y, Math.cos(a) * SPIRAL.wire));
  }
  const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.1, 8, false);
  const parts: THREE.BufferGeometry[] = [coil];
  for (let i = 0; i < n; i++) {
    const a = angleOf(i);
    const y = -i * SPIRAL.dy;
    const from = new THREE.Vector3(Math.sin(a) * SPIRAL.wire, y, Math.cos(a) * SPIRAL.wire);
    const to = new THREE.Vector3(Math.sin(a) * (SPIRAL.ring - 1.05), y - 0.02, Math.cos(a) * (SPIRAL.ring - 1.05));
    const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -0.22, 0));
    parts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 24, 0.07, 6, false));
  }
  const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()))!;
  parts.forEach((g) => g.dispose());
  return { geo, hull: hullGeometry(geo) };
}

type Live = { group: THREE.Group; lift: THREE.Group; built: BuiltObject; on: THREE.Mesh; off: THREE.Mesh };

function Coil({ projects, at, hover }: { projects: Project[]; at: At; hover: React.RefObject<number> }) {
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const root = useRef<THREE.Group>(null);
  const wire = useMemo(() => buildWire(projects.length), [projects.length]);
  const c = useMemo(() => coaster(), []);
  const led = useMemo(() => new THREE.SphereGeometry(0.11, 16, 12), []);
  const builts = useMemo(() => projects.map((p) => buildObject(p.slug, () => invalidate())), [projects, invalidate]);
  const live = useRef<(Live | null)[]>([]);
  useEffect(
    () => () => {
      builts.forEach(disposeObject);
      wire.geo.dispose();
      wire.hull.dispose();
      led.dispose();
    },
    [builts, wire, led],
  );

  useFrame(() => {
    const f = at.f;
    const g = root.current;
    if (!g) return;
    g.rotation.y = SPIRAL.front - f * SPIRAL.step;
    const y = -f * SPIRAL.dy;
    camera.position.set(0, y + 4.4, 17.5);
    camera.lookAt(0.15, y - 0.1, 0);
    live.current.forEach((o, i) => {
      if (!o) return;
      const d = Math.min(1, Math.abs(i - f));
      const near = 1 - d;
      // The project in front lifts off its coaster; the others step back a shade, as on the bench.
      const lift = near * 0.22 + (hover.current === i ? 0.12 : 0);
      o.lift.position.y = 0.08 + lift;
      o.built.dim.value = Math.min(0.5, Math.abs(i - f) * 0.42);
      o.on.visible = near > 0.5;
      o.off.visible = !o.on.visible;
    });
  });

  return (
    <group ref={root}>
      <mesh geometry={wire.geo} material={toon(CREAM, NO_DIM)} />
      <mesh geometry={wire.hull} material={outlineMaterial()} />
      {projects.map((p, i) => {
        const a = angleOf(i);
        const y = -i * SPIRAL.dy;
        const built = builts[i];
        return (
          <group key={p.slug}>
            <group
              position={[Math.sin(a) * SPIRAL.ring, y, Math.cos(a) * SPIRAL.ring]}
              rotation={[0, a, 0]}
              ref={(gr) => bindGroup(live.current, i, built, gr)}
              userData={{ index: i }}
            >
              <mesh geometry={c.geo} material={toon(COASTER, NO_DIM)} />
              <mesh geometry={c.hull} material={outlineMaterial()} />
              {/* The coaster's LED, on its front corner: it lights in the project's colour when it comes round to the front. */}
              <mesh geometry={led} position={LED_AT} material={toon(`glow:${p.world.accent}`, NO_DIM)} visible={false} ref={(m) => bindLed(live.current, i, "on", m)} />
              <mesh geometry={led} position={LED_AT} material={toon(LED_OFF, NO_DIM)} ref={(m) => bindLed(live.current, i, "off", m)} />
              <mesh geometry={built.shadowGeo} position={[0.1, 0.085, 0.12]}>
                <meshBasicMaterial color={INK} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
              </mesh>
              <group position={[0, 0.08, 0]} name="lift">
                <ObjectMeshes built={built} />
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}

/** Ref callbacks fill the per-project handles the frame loop reads (written outside render). */
function bindGroup(list: (Live | null)[], i: number, built: BuiltObject, g: THREE.Group | null) {
  if (!g) return;
  const lift = g.getObjectByName("lift") as THREE.Group;
  list[i] = { ...(list[i] ?? ({} as Live)), group: g, lift, built };
}
function bindLed(list: (Live | null)[], i: number, which: "on" | "off", m: THREE.Mesh | null) {
  if (!m) return;
  list[i] = { ...(list[i] ?? ({} as Live)), [which]: m };
}

/**
 * Pointing and clicking: which project's coaster or object is under the pointer. Listens on the
 * canvas itself; a hovered object lifts a little and the cursor says it can be clicked.
 */
function Picker({ hover, onPick }: { hover: React.RefObject<number>; onPick: React.RefObject<(i: number) => void> }) {
  const { camera, scene, gl, invalidate } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector2();
    const box = new THREE.Box3();
    const hitAt = new THREE.Vector3();
    // Each project counts as its whole box (coaster and object), nearest one first: easy to hit.
    const pick = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      v.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      let best = -1;
      let near = Infinity;
      scene.traverse((o) => {
        if (o.type !== "Group" || o.userData.index === undefined) return;
        box.setFromObject(o);
        if (!ray.ray.intersectBox(box, hitAt)) return;
        const dist = hitAt.distanceTo(ray.ray.origin);
        if (dist < near) {
          near = dist;
          best = o.userData.index as number;
        }
      });
      return best;
    };
    const set = (i: number) => {
      if (i === hover.current) return;
      hover.current = i;
      el.style.cursor = i >= 0 ? "pointer" : "";
      invalidate();
    };
    const move = (e: PointerEvent) => e.pointerType === "mouse" && set(pick(e.clientX, e.clientY));
    const leave = () => set(-1);
    const click = (e: MouseEvent) => {
      const i = pick(e.clientX, e.clientY);
      if (i >= 0) onPick.current(i);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("click", click);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("click", click);
    };
  }, [camera, scene, gl, invalidate, hover, onPick]);
  return null;
}

export default function SpiralCanvas({
  projects,
  at,
  onInvalidate,
  onPick,
}: {
  projects: Project[];
  at: At;
  onInvalidate: (fn: () => void) => void;
  /** A click on a project's object (its index). */
  onPick: (i: number) => void;
}) {
  const hover = useRef(-1);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  useEffect(() => () => releaseMaterials(), []);
  return (
    <Canvas
      flat
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: 30, near: 0.1, far: 120 }}
      gl={{ alpha: true, antialias: true, powerPreference: "default" }}
      onCreated={(s) => onInvalidate(s.invalidate)}
    >
      <Coil projects={projects} at={at} hover={hover} />
      <Picker hover={hover} onPick={pick} />
    </Canvas>
  );
}
