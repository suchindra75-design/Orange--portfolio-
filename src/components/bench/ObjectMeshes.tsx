"use client";

import type { BuiltObject } from "./build";
import { outlineMaterial, toon } from "./toon";

/**
 * One bench object's meshes, centred and scaled exactly as on the bench (bench/build.ts): parts
 * merged by colour, the ink outline hull, flat screens with their real pictures. Shared by the
 * home bench, the lab's turntable, the project page's spin and the /projects spiral, so an object
 * is drawn the same way everywhere.
 */
export function ObjectMeshes({ built, outline = true }: { built: BuiltObject; outline?: boolean }) {
  const { scale, x, z } = built.norm;
  return (
    <group scale={scale} position={[x * scale, 0, z * scale]}>
      {built.meshes.map((m) => (
        <mesh key={m.color} geometry={m.geo} material={toon(m.color, built.dim)} />
      ))}
      <mesh geometry={built.hull} material={outlineMaterial()} visible={outline} />
      {built.screens.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={s.mat} position={s.at} rotation={s.rot} />
      ))}
    </group>
  );
}
