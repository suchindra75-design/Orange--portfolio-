"use client";

import { useEffect } from "react";
import type * as THREE from "three";
import { advance, useThree } from "@react-three/fiber";
import { breathe } from "@/lib/idle";

/**
 * WARM-UP for a small 3D scene (put it last inside the <Canvas>). Left alone, the first frame
 * compiles every shader and uploads every texture at once: up to a second frozen on a phone, right
 * as the scene scrolls in. Here the shaders compile in parallel off the main thread and the
 * textures and meshes go up a few per quiet moment. Keep `frameloop="never"` until `onWarm`; the still picture
 * (or the empty stage) holds the place meanwhile.
 *
 * `onWarm` gets how long one whole frame takes this graphics chip, in ms. A scene that is too heavy
 * doesn't look slow at first: its unfinished frames queue up, and then the page stops for up to a
 * second to let them drain. So a scene that fills the screen lowers its own sharpness to fit.
 */
export function Warm({ onWarm }: { onWarm: (ms: number) => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const get = useThree((s) => s.get);
  useEffect(() => {
    let gone = false;
    void (async () => {
      await breathe();
      if (gone) return;
      await gl.compileAsync(scene, camera).catch(() => {});
      const maps = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const x of Array.isArray(m) ? m : m ? [m] : []) {
          const t = (x as THREE.MeshBasicMaterial).map;
          if (t?.image) maps.add(t);
        }
      });
      for (const t of maps) {
        await breathe();
        if (gone) return;
        gl.initTexture(t);
      }
      // The chip prepares each piece the first time it is really drawn, compiled or not. So draw them
      // now, four at a time, while the still picture is in front (layers, so no light changes and
      // nothing compiles again).
      const meshes: THREE.Object3D[] = [];
      scene.traverseVisible((o) => (o as THREE.Mesh).isMesh && meshes.push(o));
      for (let i = 0; i < meshes.length; i += 4) {
        await breathe();
        if (gone) return;
        const now = new Set(meshes.slice(i, i + 4));
        const was = meshes.map((o) => [o.layers.mask, o.frustumCulled] as const);
        for (const o of meshes) {
          if (now.has(o)) o.frustumCulled = false;
          else o.layers.mask = 0;
        }
        gl.render(scene, camera);
        meshes.forEach((o, k) => ([o.layers.mask, o.frustumCulled] = was[k]));
      }
      const ctx = gl.getContext();
      const px = new Uint8Array(4);
      let ms = Infinity;
      for (let i = 0; i < 3; i++) {
        await breathe();
        if (gone) return;
        ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); // let earlier work finish first
        const t0 = performance.now();
        advance(t0, true, get());
        ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); // waits for the chip
        ms = Math.min(ms, performance.now() - t0);
      }
      await breathe();
      if (gone) return;
      onWarm(ms);
      invalidate();
    })();
    return () => {
      gone = true;
    };
    // Once per canvas: onWarm only ever flips a switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, invalidate, get]);
  return null;
}
