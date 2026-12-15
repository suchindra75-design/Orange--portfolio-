import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { roundedRect } from "./toon";

/**
 * THE STUDIO LOOK (15 Dec 2026): the project objects as a product shot, for the spin and the spiral.
 * The owner found the flat sticker objects not premium enough, so here the same models are lit like
 * a product photograph: a soft room light made in code (no file to download), one warm key light
 * casting a soft shadow, and real finishes picked from each part's colour.
 *
 * - Pale greys (a laptop's shell, a hinge): satin anodised metal.
 * - Near-blacks (keyboards, bezels, boards): soft-touch plastic with a faint satin coat.
 * - Creams (coasters, paper, the wire): matte ceramic.
 * - Everything else: satin painted plastic.
 * - "glow:#hex" (LEDs, the orb): lit from inside.
 * Satin, never mirror gloss and never glass: the site stays warm and quiet.
 *
 * Materials are cached by colour and dim uniform, like toon.ts, and released with `releaseStudio`.
 */

type DimUniform = { value: number };

function finish(hex: string): Partial<THREE.MeshPhysicalMaterialParameters> {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (hsl.l > 0.86) return { roughness: 0.62, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5 };
  if (hsl.s < 0.16 && hsl.l > 0.5) return { roughness: 0.34, metalness: 0.82 };
  if (hsl.l < 0.2) return { roughness: 0.5, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.35 };
  if (hsl.s < 0.16) return { roughness: 0.42, metalness: 0.45 };
  return { roughness: 0.4, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.32 };
}

const cache = new Map<string, THREE.Material>();

/** The studio material for one colour; `dim` steps the whole object back a shade (as toon's does). */
export function studio(color: string, dim: DimUniform) {
  const key = `${color}|${(dim as unknown as { id?: number }).id ?? "x"}`;
  let m = cache.get(key);
  if (m) return m;
  const glow = color.startsWith("glow:");
  const hex = color.replace(/^glow:/, "");
  const mat = glow
    ? new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 1.15, roughness: 0.3 })
    : new THREE.MeshPhysicalMaterial({ color: hex, envMapIntensity: 1, ...finish(hex) });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDim = dim;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float uDim;\nvoid main() {")
      .replace("#include <dithering_fragment>", "gl_FragColor.rgb *= 1.0 - uDim * 0.6;\n#include <dithering_fragment>");
  };
  m = mat;
  cache.set(key, m);
  return m;
}

export function releaseStudio() {
  cache.forEach((m) => m.dispose());
  cache.clear();
  softShadowTex?.dispose();
  softShadowTex = null;
}

/** The studio coaster: the same 2.3 tile, but with softly rounded edges that catch the light. */
let coasterGeo: THREE.BufferGeometry | null = null;
export function studioCoaster() {
  if (!coasterGeo) {
    coasterGeo = new THREE.ExtrudeGeometry(roundedRect(2.24, 2.24, 0.3), {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 10,
    });
    coasterGeo.rotateX(-Math.PI / 2);
    coasterGeo.translate(0, 0.02, 0);
  }
  return coasterGeo;
}
export const STUDIO_COASTER = "#EFE3D4";

/** A soft contact shadow (blurred rounded rectangle): the dark where an object meets its coaster. */
let softShadowTex: THREE.CanvasTexture | null = null;
export function softShadow() {
  if (!softShadowTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.filter = "blur(22px)";
    g.fillStyle = "#000";
    g.beginPath();
    g.roundRect(56, 56, 144, 144, 34);
    g.fill();
    softShadowTex = new THREE.CanvasTexture(c);
  }
  return softShadowTex;
}

/**
 * Sets a canvas up for the studio: a soft room for reflections (built in code), neutral tone
 * mapping that keeps the project colours true, and soft shadows.
 */
export function setupStudio(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  const pm = new THREE.PMREMGenerator(gl);
  const room = new RoomEnvironment();
  const env = pm.fromScene(room, 0.04).texture;
  room.dispose();
  pm.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.3;
  return () => {
    scene.environment = null;
    env.dispose();
  };
}
