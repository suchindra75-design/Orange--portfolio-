"use client";

import type { BuiltObject } from "./build";
import { studio } from "./studio";
import { outlineMaterial, toon } from "./toon";

/**
 * One bench object's meshes, centred and scaled exactly as on the bench (bench/build.ts): parts
 * merged by colour, the ink outline hull, flat screens with their real pictures. Shared by the
 * home bench, the lab's turntable, the project page's spin and the /projects spiral, so an object
 * is the same model everywhere.
 *
 * `look`: "sticker" is the bench's printed-sticker toon with its ink edge; "studio" is the product
 * shot (bench/studio.ts): real finishes, soft shadows, no outline.
 */
export function ObjectMeshes({ built, outline = true, look = "sticker" }: { built: BuiltObject; outline?: boolean; look?: "sticker" | "studio" }) {
  const { scale, x, z } = built.norm;
  const s = look === "studio";
  return (
    <group scale={scale} position={[x * scale, 0, z * scale]}>
      {built.meshes.map((m) => (
        <mesh key={m.color} geometry={m.geo} material={s ? studio(m.color, built.dim) : toon(m.color, built.dim)} castShadow={s} receiveShadow={s} />
      ))}
      {built.movers.map((m, i) => (
        <mesh
          key={`m${i}`}
          ref={(o) => {
            m.mesh = o;
          }}
          geometry={m.geo}
          position={m.at}
          quaternion={m.rot}
          material={s ? studio(m.color, built.dim) : toon(m.color, built.dim)}
          castShadow={s}
          receiveShadow={s}
        />
      ))}
      {!s && <mesh geometry={built.hull} material={outlineMaterial()} visible={outline} />}
      {built.screens.map((sc, i) => (
        <mesh key={i} geometry={sc.geo} material={sc.mat} position={sc.at} rotation={sc.rot} />
      ))}
    </group>
  );
}
