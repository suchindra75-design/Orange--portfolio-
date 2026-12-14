"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ProjectSlug } from "@/content/projects";
import { COASTER, buildObject, coaster, disposeObject } from "@/components/bench/build";
import { ObjectMeshes } from "@/components/bench/ObjectMeshes";
import { INK, outlineMaterial, releaseMaterials, toon } from "@/components/bench/toon";

/**
 * THE SPIN, the 3D part (loaded only as the section comes near). The project's object from the
 * bench, on its coaster, turned by the page's scroll: `turn.p` (0…1) is written by Spin.tsx's
 * ScrollTrigger, which then asks for one frame. Nothing moves on its own; it draws only on request.
 */

export type Turn = { p: number };

const NO_DIM = { value: 0 };
/** One full turn across the scroll, starting three-quarters on (the bench's own view of it). */
const START = -0.65;

function Scene({ slug, turn, onFirstFrame }: { slug: ProjectSlug; turn: Turn; onFirstFrame: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const spin = useRef<THREE.Group>(null);
  const built = useMemo(() => buildObject(slug, () => invalidate()), [slug, invalidate]);
  const c = useMemo(() => coaster(), []);
  const first = useRef(true);
  useEffect(() => () => disposeObject(built), [built]);

  // Frame the coaster and the object once, to the object's own height and the canvas's shape.
  useEffect(() => {
    const h = Math.max(built.box.max.y, 1);
    const r = Math.max(2.3, h) * (size.width < size.height ? 1.25 : 1);
    camera.position.set(0, h * 0.5 + r * 1.05, r * 3.35);
    camera.lookAt(0, h * 0.34, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [built, camera, size.width, size.height, invalidate]);

  useFrame(() => {
    const g = spin.current;
    if (!g) return;
    const p = turn.p;
    g.rotation.set(0.04 - p * 0.06, START + p * Math.PI * 2, 0);
    if (first.current) {
      first.current = false;
      requestAnimationFrame(onFirstFrame);
    }
  });

  return (
    <group ref={spin}>
      <mesh geometry={c.geo} material={toon(COASTER, NO_DIM)} />
      <mesh geometry={c.hull} material={outlineMaterial()} />
      <mesh geometry={built.shadowGeo} position={[0.1, 0.085, 0.12]}>
        <meshBasicMaterial color={INK} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </mesh>
      <group position={[0, 0.08, 0]}>
        <ObjectMeshes built={built} />
      </group>
    </group>
  );
}

export default function SpinCanvas({
  slug,
  turn,
  onInvalidate,
  onReady,
}: {
  slug: ProjectSlug;
  turn: Turn;
  /** Hands Spin.tsx the function that asks for a frame. */
  onInvalidate: (fn: () => void) => void;
  onReady: () => void;
}) {
  useEffect(() => () => releaseMaterials(), []);
  return (
    <Canvas
      flat
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: 26, near: 0.1, far: 80 }}
      gl={{ alpha: true, antialias: true, powerPreference: "default" }}
      onCreated={(s) => onInvalidate(s.invalidate)}
      style={{ pointerEvents: "none" }}
    >
      <Scene slug={slug} turn={turn} onFirstFrame={onReady} />
    </Canvas>
  );
}
