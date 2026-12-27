"use client";

import { STEADY } from "@/lib/chip";
import { crispDpr } from "@/lib/crisp";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ProjectSlug } from "@/content/projects";
import { Warm } from "@/components/world/Warm";
import { buildObject, disposeObject } from "@/components/bench/build";
import { ObjectMeshes } from "@/components/bench/ObjectMeshes";
import { StudioLights } from "@/components/bench/StudioLights";
import { STUDIO_COASTER, releaseStudio, softShadow, studio, studioCoaster } from "@/components/bench/studio";
import { releaseMaterials } from "@/components/bench/toon";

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
  const c = useMemo(() => studioCoaster(), []);
  const fw = built.box.max.x - built.box.min.x;
  const fd = built.box.max.z - built.box.min.z;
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

  // The object performs while it's on screen: 30 frames a second is plenty, and none off it.
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      window.clearInterval(timer);
      if (e.isIntersecting) timer = window.setInterval(() => !document.hidden && invalidate(), 33);
    });
    io.observe(canvas);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, [canvas, invalidate]);

  useFrame((_, delta) => {
    built.perform(Math.min(delta, 0.05), 1);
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
    <>
      <StudioLights />
      <group ref={spin}>
        <mesh geometry={c} material={studio(STUDIO_COASTER, NO_DIM)} receiveShadow />
        {/* Contact shadow: the soft dark where the object meets its coaster */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.092, 0]}>
          <planeGeometry args={[fw * 1.55, fd * 1.55]} />
          <meshBasicMaterial map={softShadow()} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
        </mesh>
        <group position={[0, 0.09, 0]}>
          <ObjectMeshes built={built} look="studio" />
        </group>
      </group>
    </>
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
  useEffect(
    () => () => {
      releaseMaterials();
      releaseStudio();
    },
    [],
  );
  // The canvas is a square 1.48 times the object (.spin-canvas): sharp enough for the screen it is on.
  const side = 1.48 * Math.min(window.innerWidth * (window.innerWidth < 1024 ? 0.84 : 0.4), window.innerHeight * 0.62);
  const dpr = crispDpr(side, side);
  const [warm, setWarm] = useState(false);
  return (
    <Canvas
      resize={STEADY}
      shadows="percentage"
      frameloop={warm ? "demand" : "never"}
      dpr={dpr}
      camera={{ fov: 26, near: 0.1, far: 80 }}
      gl={{ alpha: true, antialias: true, powerPreference: "default" }}
      onCreated={(s) => onInvalidate(s.invalidate)}
      style={{ pointerEvents: "none" }}
    >
      <Scene slug={slug} turn={turn} onFirstFrame={onReady} />
      <Warm onWarm={() => setWarm(true)} />
    </Canvas>
  );
}
