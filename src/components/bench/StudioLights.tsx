"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { setupStudio } from "./studio";

/**
 * The studio's lights (bench/studio.ts): the soft room for reflections, one warm key light from the
 * upper left casting a soft shadow, and a cool rim from behind so dark parts keep their edge.
 * `reach` is the half-size of the area the key light's shadow covers, `at` its centre; `followY`, if
 * given, moves the key light and its shadow up and down with the camera each frame (the spiral).
 */
export function StudioLights({
  reach = 2.6,
  at = [0, 0, 0],
  mapSize = 2048,
  area,
  followY,
}: {
  reach?: number;
  at?: [number, number, number];
  mapSize?: number;
  /** Half-width, height and half-depth of a flat scene (the bench): the shadow map covers just that, so its texels are finer. */
  area?: readonly [number, number, number];
  followY?: () => number;
}) {
  const { gl, scene, invalidate } = useThree();
  const key = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const undo = setupStudio(gl, scene);
    invalidate();
    return undo;
  }, [gl, scene, invalidate]);
  useEffect(() => {
    const k = key.current;
    if (!k) return;
    k.target.position.set(...at);
    k.target.updateMatrixWorld();
    const cam = k.shadow.camera;
    cam.left = cam.bottom = -reach;
    cam.right = cam.top = reach;
    if (area) {
      k.updateMatrixWorld();
      const view = new THREE.Matrix4().lookAt(k.position, k.target.position, cam.up).setPosition(k.position).invert();
      const b = new THREE.Box3();
      for (const x of [-area[0], area[0]]) for (const y of [0, area[1]]) for (const z of [-area[2], area[2]]) b.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view));
      Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y });
    }
    cam.near = 0.5;
    cam.far = 40;
    cam.updateProjectionMatrix();
    invalidate();
  }, [at, reach, area, invalidate]);
  useFrame(() => {
    const k = key.current;
    if (!k || !followY) return;
    const y = followY();
    k.position.y = y + 5.5;
    k.target.position.y = y;
    k.target.updateMatrixWorld();
  });
  return (
    <>
      <directionalLight
        ref={key}
        position={[at[0] - 6, at[1] + 5.5, at[2] + 3]}
        intensity={3}
        color="#FFF1E2"
        castShadow
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
      />
      <directionalLight position={[at[0] + 5, at[1] + 3, at[2] - 6]} intensity={0.9} color="#DCE6FF" />
      <hemisphereLight args={["#FFF6EC", "#3A2A22", 0.15]} />
    </>
  );
}
