import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ProjectSlug } from "@/content/projects";
import { OBJECTS, type Act, type ObjectSpec } from "./objects";
import { hullGeometry, objectDim, roundedRect } from "./toon";

/**
 * Builds one bench object for drawing: its parts merged by colour (one mesh per colour), one ink
 * outline hull, flat screens with their real pictures (cover-fitted), a hard shadow and its box.
 * Used by the home bench (BenchCanvas) and the lab's turntable.
 *
 * Parts with an `act` stay their own meshes (`movers`), and `perform(dt, energy)` plays them: the
 * wind turbine turns, current runs down the wires, the waves cross their screen. `energy` (0 to 1)
 * eases a performance in and out; a caller that never calls it gets the object at rest.
 */
export type Mover = { color: string; geo: THREE.BufferGeometry; at: THREE.Vector3; rot: THREE.Quaternion; act: Act; curve: THREE.CatmullRomCurve3 | null; mesh: THREE.Mesh | null };
const axis = new THREE.Vector3();
const turn = new THREE.Quaternion();
const frac = (n: number) => n - Math.floor(n);

function pose(m: Mover, t: number, e: number) {
  const o = m.mesh;
  if (!o) return;
  const a = m.act;
  if (a.do === "spin") o.quaternion.copy(m.rot).multiply(turn.setFromAxisAngle(axis.set(...a.axis).normalize(), t * a.speed));
  else if (a.do === "pulse") o.scale.setScalar(1 + a.amount * e * (0.6 * Math.sin((t * a.speed + (a.phase ?? 0)) * Math.PI * 2) + 0.4 * Math.sin(t * a.speed * 9.1)));
  else if (a.do === "blink") o.scale.setScalar(frac(t * a.speed + (a.phase ?? 0)) < 0.55 || e < 0.05 ? 1 : 0.35);
  else if (a.do === "ripple") {
    const k = frac(t * a.speed + a.phase);
    o.scale.setScalar(1 + e * (k < 0.5 ? (k - 0.25) * 0.35 : -0.999 * Math.min(1, (k - 0.5) * 8)));
  } else if (m.curve) {
    const k = frac(t * a.speed + a.phase);
    m.curve.getPoint(k, o.position);
    o.scale.setScalar(0.4 + 0.6 * Math.min(1, Math.sin(k * Math.PI) * 4)); // it swells in at one end and out at the other
  }
}

export function buildObject(slug: ProjectSlug, onTexture: () => void) {
  const spec: ObjectSpec = OBJECTS[slug]();
  const dim = objectDim();
  const m = new THREE.Matrix4();
  const byColor = new Map<string, THREE.BufferGeometry[]>();
  const all: THREE.BufferGeometry[] = [];
  const lined: THREE.BufferGeometry[] = [];
  const movers: Mover[] = [];
  for (const p of spec.parts) {
    if (p.act) {
      const curve = p.act.do === "travel" ? new THREE.CatmullRomCurve3(p.act.path.map((q) => new THREE.Vector3(...q))) : null;
      const at = curve ? curve.getPoint(p.act.do === "travel" ? frac(p.act.phase) : 0) : new THREE.Vector3(...(p.at ?? [0, 0, 0]));
      movers.push({ color: p.color, geo: p.geo.clone(), at, rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))), act: p.act, curve, mesh: null });
    }
    const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()) as THREE.BufferGeometry;
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    m.compose(new THREE.Vector3(...(p.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    all.push(g);
    if (p.line !== false) lined.push(g);
    if (!p.act) byColor.set(p.color, [...(byColor.get(p.color) ?? []), g]);
    p.geo.dispose();
  }
  const meshes = [...byColor].map(([color, gs]) => ({ color, geo: mergeGeometries(gs)! }));
  // Small details (keys, pins, wires, LEDs) carry no ink edge of their own: outlined, they'd be noise.
  const hull = hullGeometry(mergeGeometries(lined)!);
  const plays: ((t: number) => void)[] = [];
  const screens = spec.screens.map((s) => {
    const mat = new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false });
    const geo = new THREE.PlaneGeometry(s.w, s.h);
    const fit = (tex: THREE.Texture, iw: number, ih: number) => {
      // Cover-fit the image into the screen without stretching it.
      const a = iw / ih;
      const b = s.w / s.h;
      tex.repeat.set(a > b ? b / a : 1, a > b ? 1 : a / b);
      tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      mat.map = tex;
      mat.needsUpdate = true;
      onTexture();
    };
    if (typeof s.src === "string") {
      new THREE.TextureLoader().load(s.src, (tex) => fit(tex, (tex.image as HTMLImageElement).width, (tex.image as HTMLImageElement).height));
    } else {
      const c = s.src();
      const tex = new THREE.CanvasTexture(c);
      fit(tex, c.width, c.height);
      if (s.play) {
        const g = c.getContext("2d")!;
        plays.push((t) => {
          s.play!(g, c.width / 2, c.height / 2, t);
          tex.needsUpdate = true;
        });
      }
    }
    return { mat, geo, at: s.at, rot: s.rot ?? [0, 0, 0] };
  });
  // One kit: every object is scaled to the same footprint and height and centred on its coaster,
  // so a laptop and a headband read as siblings rather than a jumble of sizes.
  const bounds = new THREE.Box3();
  for (const g of all) {
    g.computeBoundingBox();
    bounds.union(g.boundingBox!);
  }
  const size = bounds.getSize(new THREE.Vector3());
  const scale = Math.min(FOOT / Math.max(size.x, size.z), HEIGHT / Math.max(size.y, 0.01), 1.25);
  const norm = { scale, x: -(bounds.min.x + bounds.max.x) / 2, z: -(bounds.min.z + bounds.max.z) / 2 };
  const fw = size.x * scale;
  const fd = size.z * scale;
  const shadowGeo = new THREE.ShapeGeometry(roundedRect(fw, fd, Math.min(fw, fd) * 0.22), 4);
  shadowGeo.rotateX(-Math.PI / 2);
  const box = new THREE.Box3(new THREE.Vector3(-fw / 2, 0, -fd / 2), new THREE.Vector3(fw / 2, Math.max(size.y, 0.2) * scale, fd / 2));
  let clock = 0;
  let drawn = -1;
  const perform = (dt: number, energy: number) => {
    clock += dt * energy;
    for (const mv of movers) pose(mv, clock, energy);
    if (energy > 0.02 && clock - drawn > 1 / 20) {
      drawn = clock; // the drawn screens redraw 20 times a second: plenty for a small screen
      plays.forEach((f) => f(clock));
    }
  };
  return { dim, meshes, movers, perform, hull, screens, shadowGeo, box, norm };
}

/** The footprint and height every object is scaled to (bench units; a coaster is 2.3 across). */
const FOOT = 1.85;
const HEIGHT = 1.5;

export type BuiltObject = ReturnType<typeof buildObject>;

export function disposeObject(b: BuiltObject) {
  b.meshes.forEach((x) => x.geo.dispose());
  b.movers.forEach((x) => x.geo.dispose());
  b.hull.dispose();
  b.shadowGeo.dispose();
  b.screens.forEach((s) => {
    s.geo.dispose();
    s.mat.map?.dispose();
    s.mat.dispose();
  });
}

/** The coaster every object sits on: a cream tile with the sticker edge (one geometry, shared). */
let coasterGeo: THREE.BufferGeometry | null = null;
let coasterHull: THREE.BufferGeometry | null = null;
export function coaster() {
  if (!coasterGeo) {
    coasterGeo = new THREE.ExtrudeGeometry(roundedRect(2.3, 2.3, 0.32), { depth: 0.08, bevelEnabled: false, curveSegments: 6 });
    coasterGeo.rotateX(-Math.PI / 2);
    coasterHull = hullGeometry(coasterGeo);
  }
  return { geo: coasterGeo, hull: coasterHull! };
}
export const COASTER = "#FFFAF4";
