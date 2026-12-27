"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { Canvas, advance, createPortal, useFrame, useThree, type RootState } from "@react-three/fiber";
import { gsap } from "@/lib/gsap";
import { bench, tourFrame } from "@/lib/bench";
import { projects, type ProjectSlug } from "@/content/projects";
import { crispDpr } from "@/lib/crisp";
import { chip, STEADY } from "@/lib/chip";
import { breathe } from "@/lib/idle";
import { BENCH } from "@/content/bench";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildObject, disposeObject, type BuiltObject } from "./build";
import { ObjectMeshes } from "./ObjectMeshes";
import { StudioLights } from "./StudioLights";
import { STUDIO_COASTER, releaseStudio, softShadow, studio, studioCoaster } from "./studio";
import { CREAM, INK, releaseMaterials } from "./toon";
import { StickerContent, StickerInvalidate, useStickerHandover, useStickerSpecs, useStickerMotions } from "@/components/world/HeroStickers";

/**
 * THE BENCH (home hero, desktop with a mouse): one canvas, one WebGL context, two layers.
 *   1. The bench: a cutting-mat table and the eight project objects, seen by the crane camera,
 *      in the studio look (bench/studio.ts: soft studio light, real finishes, soft shadows).
 *   2. The hero's three vinyl stickers, drawn on top with their own pixel camera (HeroStickers).
 *
 * Rendering: frameloop "never". The canvas draws inside GSAP's ticker, after Lenis and
 * ScrollTrigger have updated, so the crane, the card and the page always agree on the same frame
 * (no one-frame slip between DOM and WebGL). It draws only when asked (scroll, pointer, springs
 * still moving) and never while the hero is off screen.
 *
 * The DOM owns every word and every click: the canvas projects each object's box onto its DOM hit
 * area and label (`targets`), and stands his card on the bench's front edge (`card`).
 */

export type BenchTargets = {
  hits: Partial<Record<ProjectSlug, HTMLElement | null>>;
  /** The small name tag under each object (index and name), placed every frame. */
  tags: Partial<Record<ProjectSlug, HTMLElement | null>>;
  label: HTMLElement | null;
  card: HTMLElement | null;
  fig: HTMLElement | null;
};

const SLUGS = projects.map((p) => p.slug);
const N = SLUGS.length;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Development only: `?benchStill=overview` or `?benchStill=<slug>` renders a clean still (no
 * page, transparent background) for the posters and the phone tray's object pictures
 * (tools/bench-stills, private). Production builds never read it.
 */
const STILL: string | null =
  process.env.NODE_ENV !== "production" && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("benchStill") : null;
const STILL_SLUG = STILL && STILL !== "overview" ? (STILL as ProjectSlug) : null;
const STILL_VIEW: string | null = STILL ? new URLSearchParams(window.location.search).get("benchView") : null;
const STILL_ZOOM = STILL ? Number(new URLSearchParams(window.location.search).get("benchZoom")) : 0;

/** The objects perform (bench/build.ts) unless this is a still or the visitor prefers less motion. */
const LIVELY = !STILL && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The cursor, -1…1 across the hero, for the overview's small parallax. */
const pointerN = { x: 0, y: 0 };

/** Camera: the start (low, the bench a strip under his card) and the overview (55° over the bench). */
const CAM = {
  from: { pos: new THREE.Vector3(0, 0.9, 16), at: new THREE.Vector3(0, 4.3, 0) },
  to: { pos: new THREE.Vector3(-1.85, 14.8, 11.4), at: new THREE.Vector3(-1.85, 0, -0.1) },
};
/** Phones held upright: the overview from above the bench's right-hand end, so the 2 × 4 fills the height. */
const PHONE_CAM = { pos: new THREE.Vector3(15.5, 19.5, 0.3), at: new THREE.Vector3(0.4, 0, 0) };

type Live = {
  slug: ProjectSlug;
  group: THREE.Group;
  lift: THREE.Group;
  shadow: THREE.Mesh;
  dim: { value: number };
  screens: THREE.MeshBasicMaterial[];
  box: THREE.Box3;
  perform: (dt: number, energy: number) => void;
  s: { lift: number; liftV: number; back: number; dim: number; play: number };
};

/** What the key light's shadow has to cover: the table, and the objects standing on it. */
const BENCH_AREA = [6.6, 2.4, 4.1] as const;
/** Coasters never dim: only the objects on them step back while touring. */
const COASTER_DIM = { value: 0 };

/**
 * The eight models, made one per quiet moment before the canvas exists. Made together as it
 * mounted, they froze a phone for more than a second right after the page opened.
 */
function useModels() {
  const [models, setModels] = useState<Map<ProjectSlug, BuiltObject> | null>(null);
  useEffect(() => {
    let gone = false;
    const made = new Map<ProjectSlug, BuiltObject>();
    void (async () => {
      studioCoaster();
      for (const slug of SLUGS) {
        await breathe();
        if (gone) return;
        made.set(slug, buildObject(slug, bench.requestRender));
      }
      await breathe();
      if (!gone) setModels(made);
    })();
    return () => {
      gone = true;
      made.forEach(disposeObject);
    };
  }, []);
  return models;
}

/** One object on its coaster: parts merged by colour, flat screens, a soft contact shadow. */
function BenchObject({ slug, built, onLive }: { slug: ProjectSlug; built: BuiltObject; onLive: (o: Live) => void }) {
  const group = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const c = useMemo(() => studioCoaster(), []);

  useEffect(() => {
    onLive({ slug, group: group.current!, lift: lift.current!, shadow: shadow.current!, dim: built.dim, screens: built.screens.map((x) => x.mat), box: built.box, perform: built.perform, s: { lift: 0, liftV: 0, back: 0, dim: 0, play: 0 } });
  }, [built, onLive, slug]);

  const place = BENCH[slug];
  return (
    <group ref={group} position={[place.x, 0, place.z]} rotation={[0, (place.turn * Math.PI) / 180, 0]}>
      <mesh geometry={c} material={studio(STUDIO_COASTER, COASTER_DIM)} castShadow receiveShadow />
      {/* A soft contact shadow on the coaster: the dark where the object meets it */}
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.092, 0]}>
        <planeGeometry args={[(built.box.max.x - built.box.min.x) * 1.55, (built.box.max.z - built.box.min.z) * 1.55]} />
        <meshBasicMaterial map={softShadow()} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={lift} position={[0, 0.09, 0]}>
        <ObjectMeshes built={built} look="studio" />
      </group>
    </group>
  );
}

function Table() {
  if (STILL_SLUG) return null;
  return <TableMeshes />;
}

/** The cutting mat's printed grid: one ink line per bench unit at 8%, on cream (lit like the rest). */
function gridTexture() {
  const c = document.createElement("canvas");
  c.width = 1260;
  c.height = 760;
  const g = c.getContext("2d")!;
  g.fillStyle = CREAM;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "rgba(20,15,11,.09)";
  g.lineWidth = 2;
  for (let x = 30; x < c.width; x += 100) g.strokeRect(x, -2, 0, c.height + 4);
  for (let y = 80; y < c.height; y += 100) g.strokeRect(-2, y, c.width + 4, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function TableMeshes() {
  const grid = useMemo(() => gridTexture(), []);
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({ map: grid, roughness: 0.72, clearcoat: 0.1, clearcoatRoughness: 0.6 }), [grid]);
  const slab = useMemo(() => new RoundedBoxGeometry(12.6, 0.36, 7.6, 4, 0.12), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(12.4, 7.4).rotateX(-Math.PI / 2), []);
  useEffect(() => () => [slab, plane, top, grid].forEach((x) => x.dispose()), [slab, plane, top, grid]);
  return (
    <group>
      <mesh geometry={slab} material={studio(CREAM, { value: 0 })} position={[0, -0.18, 0]} castShadow receiveShadow />
      <mesh geometry={plane} material={top} position={[0, 0.002, 0]} receiveShadow />
      {/* The table's soft shadow on the orange, falling down and to the right */}
      <mesh position={[0.5, -0.4, 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 13.3]} />
        <meshBasicMaterial map={softShadow()} color={INK} transparent opacity={0.6} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

const v = new THREE.Vector3();
const corners = Array.from({ length: 8 }, () => new THREE.Vector3());

/** Projects a box (in an object's local space) to a rect in the hero's own pixels. */
function screenRect(box: THREE.Box3, obj: THREE.Object3D, cam: THREE.Camera, w: number, h: number) {
  const { min, max } = box;
  let i = 0;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) corners[i++].set(x, y, z);
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (const c of corners) {
    c.applyMatrix4(obj.matrixWorld).project(cam);
    const sx = (c.x * 0.5 + 0.5) * w;
    const sy = (-c.y * 0.5 + 0.5) * h;
    l = Math.min(l, sx);
    r = Math.max(r, sx);
    t = Math.min(t, sy);
    b = Math.max(b, sy);
  }
  return { l, t, r, b };
}

/**
 * The label sits above the object, or below it when there's no room above (the chips and nav
 * live up there), and never runs off the sides.
 */
const LABEL_TOP = 120;
const labelWidth = new WeakMap<Element, number>(); // measured once per label, not every frame (a forced layout)
function placeLabel(el: HTMLElement, r: { l: number; t: number; r: number; b: number }, w: number) {
  const child = el.firstElementChild as HTMLElement | null;
  let half = child ? labelWidth.get(child) : 0;
  if (half === undefined && child) labelWidth.set(child, (half = child.offsetWidth));
  half ??= 0;
  const x = Math.min(w - 16 - half / 2, Math.max(16 + half / 2, (r.l + r.r) / 2));
  const above = r.t - 14 > LABEL_TOP;
  el.style.transform = above ? `translate3d(${x.toFixed(1)}px, ${(r.t - 14).toFixed(1)}px, 0) translate(-50%, -100%)` : `translate3d(${x.toFixed(1)}px, ${(r.b + 14).toFixed(1)}px, 0) translate(-50%, 0)`;
}

const pos = new THREE.Vector3();
const at = new THREE.Vector3();
const tpos = new THREE.Vector3();
const tat = new THREE.Vector3();
const fpos = new THREE.Vector3();
const fat = new THREE.Vector3();
type CardPoint = { x: number; y: number; ok: boolean; tour: number };
type Focus = { v: number; slug: ProjectSlug | null; par: { x: number; y: number; vx: number; vy: number } };

/**
 * Where the tour's camera frames one object. Wide screens: the object right of centre, its panel
 * on the left. Narrow (portrait) windows: the panel sits across the top, so the object is framed
 * centred in the lower part of the view, below it.
 */
function frameObject(i: number, outPos: THREE.Vector3, outAt: THREE.Vector3, back: number, narrow: boolean, phone = false) {
  const o = BENCH[SLUGS[Math.max(0, Math.min(N - 1, i))]];
  if (phone) {
    // Phones: from the front, as each object is designed to be seen, framed in the upper part of
    // the view; the project's card is a sheet along the bottom. (The camera swings round from the
    // overview's end-on view as the tour starts.)
    outAt.set(o.x, 0.3, o.z + 1.6);
    outPos.set(o.x, 7.9, o.z + 8.1);
    return;
  }
  if (narrow) {
    const b = Math.min(back, 1.9);
    outAt.set(o.x, 0.5, o.z - 2.1 * b);
    outPos.set(o.x, 7.2 * b, o.z + 5.6 * b);
    return;
  }
  outAt.set(o.x - 1.5, 0.55, o.z - 0.15);
  outPos.set(o.x - 0.9, 6.6 * back, o.z + 8.2 * back);
}

/** One frame of the bench: camera (crane, tour, focus), every object, and their DOM boxes. */
function stepRig(camera: THREE.PerspectiveCamera, w: number, h: number, objects: Live[], targets: BenchTargets, card: CardPoint, f: Focus, delta: number) {
  const dt = Math.min(delta, 1 / 30);
  const st = bench.get();
  const p = STILL ? 1 : st.crane;
  const e = ease(p);
  const tour = STILL ? tourFrame(-1, N) : tourFrame(st.step, N);
  let moving = false;

  // The crane: one move from the hero's eye line up and over the bench. Narrow screens step back.
  const narrow = w / h < 1;
  // Phones held upright: the bench turns a quarter so its long side runs up the screen (2 × 4).
  const phone = w / h < 0.75;
  // Narrow windows lose the list, so the bench can come closer and fill the width.
  const back = narrow ? Math.max(1, 1.3 / (w / h)) : Math.max(1, 1.75 / (w / h));
  pos.lerpVectors(CAM.from.pos, CAM.to.pos, e);
  at.lerpVectors(CAM.from.at, CAM.to.at, e);
  // Wide screens leave room on the left for the project list; narrow ones hide it and centre the bench.
  if (narrow) {
    pos.x -= CAM.to.at.x * e;
    at.x -= CAM.to.at.x * e;
  }
  pos.sub(at).multiplyScalar(THREE.MathUtils.lerp(1, back, e)).add(at);
  // A crane, not a lift: the camera swings out to the side on its way up, then settles square.
  pos.x += Math.sin(Math.PI * e) * 2.4;
  if (phone) {
    // From the hero's eye line to above the bench's right-hand end, looking along it.
    tpos.set(PHONE_CAM.pos.x, PHONE_CAM.pos.y * (0.46 / Math.max(0.36, w / h)), PHONE_CAM.pos.z);
    pos.lerpVectors(CAM.from.pos, tpos, e);
    at.lerpVectors(CAM.from.at, PHONE_CAM.at, e);
    pos.z += Math.sin(Math.PI * e) * 2.4;
  }

  // The tour: scrolling walks the camera from project to project (lib/bench.ts, tourFrame).
  if (tour.w > 0) {
    frameObject(tour.a, tpos, tat, back, narrow, phone);
    frameObject(tour.b, fpos, fat, back, narrow, phone);
    tpos.lerp(fpos, tour.k);
    tat.lerp(fat, tour.k);
    pos.lerp(tpos, tour.w);
    at.lerp(tat, tour.w);
  }

  // At the overview the camera leans a little toward the cursor (depth you can feel, never a drift).
  const par = f.par;
  const w8 = smooth(0.85, 1, p) * (1 - tour.w) * (st.focus || STILL ? 0 : 1);
  par.vx += (-60 * (par.x - pointerN.x * w8) - 14 * par.vx) * dt;
  par.vy += (-60 * (par.y - pointerN.y * w8) - 14 * par.vy) * dt;
  par.x += par.vx * dt;
  par.y += par.vy * dt;
  if (Math.abs(par.vx) + Math.abs(par.vy) > 1e-4 || Math.abs(par.x - pointerN.x * w8) + Math.abs(par.y - pointerN.y * w8) > 1e-4) moving = true;
  pos.x += par.x * 0.7;
  pos.y -= par.y * 0.45;

  // Focus (opening a project): fly in over that object.
  const fTarget = st.focus ? 1 : 0;
  if (st.focus) f.slug = st.focus;
  f.v += (fTarget - f.v) * (1 - Math.exp(-dt * (st.focus ? 5.5 : 4)));
  if (Math.abs(f.v - fTarget) > 0.001) moving = true;
  else f.v = fTarget;
  if (f.slug && f.v > 0) {
    const o = BENCH[f.slug];
    fat.set(o.x, 0.7, o.z);
    fpos.set(o.x * 0.9 - 0.3, 5.6, o.z + 5.4);
    const fe = ease(f.v);
    pos.lerp(fpos, fe);
    at.lerp(fat, fe);
  }
  if (STILL_SLUG) {
    // A still of one object: three-quarter view from the front right, framed to its size.
    const o = BENCH[STILL_SLUG];
    const spec = objects.find((x) => x.slug === STILL_SLUG)!;
    const size = spec.box.getSize(v);
    // The coaster (2.3 across) is in the picture too; `&benchZoom=` moves in closer for a gallery render.
    const r = Math.max(size.x, size.y, size.z, 2.5) * (STILL_ZOOM || 1);
    at.set(o.x, size.y * 0.35, o.z);
    pos.set(o.x + r * 0.9, r * 1.55 + size.y * 0.4, o.z + r * 2.2);
    // `&benchView=` picks another angle, for a project's gallery of renders.
    if (STILL_VIEW === "hero") pos.set(o.x - r * 0.85, r * 1.05 + size.y * 0.3, o.z + r * 2.1);
    if (STILL_VIEW === "top") pos.set(o.x + r * 0.2, r * 3.1, o.z + r * 1.1);
    if (STILL_VIEW === "side") pos.set(o.x + r * 2.2, r * 0.75 + size.y * 0.3, o.z + r * 0.8);
  }
  camera.position.copy(pos);
  camera.lookAt(at);
  camera.updateMatrixWorld();

  const overview = smooth(0.86, 0.98, p) * (1 - smooth(0.02, 0.25, tour.w));
  const current = tour.current >= 0 ? SLUGS[tour.current] : null;

  // Each object: pops onto its coaster during the crane (back row first), lifts when pointed at or toured.
  objects.forEach((o, i) => {
    const place = BENCH[o.slug];
    const order = (place.z + 3.5) / 7; // back row lands first
    const drop = 1 - smooth(0.28 + order * 0.32, 0.5 + order * 0.32, p);
    const hot = st.hover === o.slug || st.focus === o.slug || (current === o.slug && tour.w > 0.5);
    const s = o.s;
    // Lift: a spring with a little overshoot ("slap and settle").
    const tl = hot ? 0.42 : 0;
    s.liftV += (-170 * (s.lift - tl) - 13 * s.liftV) * dt;
    s.lift += s.liftV * dt;
    // While touring, the other projects step back a shade so the one in focus reads first.
    const out = tour.w > 0.5 && current !== null && current !== o.slug ? 1 : 0;
    s.dim += (out * 0.32 - s.dim) * (1 - Math.exp(-dt * 7));
    if (Math.abs(s.liftV) > 1e-3 || Math.abs(s.lift - tl) > 1e-3 || Math.abs(s.dim - out * 0.32) > 1e-3) moving = true;
    // Performing: the project in focus works at full pace, the rest idle along quietly at the overview.
    if (LIVELY && p > 0.4) {
      s.play += ((hot ? 1 : current ? 0 : 0.55) - s.play) * (1 - Math.exp(-dt * 3));
      o.perform(dt, s.play);
    }
    o.lift.position.y = 0.09 + s.lift + drop * drop * 1.1;
    o.lift.scale.setScalar(1 - drop * 0.45);
    o.group.scale.setScalar(1 - drop * 0.25);
    o.group.visible = drop < 0.999 && (!STILL_SLUG || o.slug === STILL_SLUG);
    // The shadow stays on the coaster; it spreads and softens as the object rises.
    o.shadow.position.set(s.lift * 0.3, 0.092, s.lift * 0.34);
    o.shadow.scale.setScalar(1 + s.lift * 0.25);
    (o.shadow.material as THREE.MeshBasicMaterial).opacity = 0.55 - s.lift * 0.3;
    o.dim.value = s.dim;
    for (const m of o.screens) m.color.setScalar(1 - 0.6 * s.dim);
    o.group.updateMatrixWorld();

    // Hand the object's box to its DOM hit area, its name tag and (if pointed at) the label.
    const r = screenRect(o.box, o.lift, camera, w, h);
    const hit = targets.hits[o.slug];
    if (hit) {
      // A 100px box scaled to the object: transforms only, so placing it never costs a layout.
      hit.style.transform = `translate3d(${r.l.toFixed(1)}px, ${r.t.toFixed(1)}px, 0) scale(${(Math.max(44, r.r - r.l) / 100).toFixed(4)}, ${(Math.max(44, r.b - r.t) / 100).toFixed(4)})`;
      const z = String(10 + i);
      if (hit.style.zIndex !== z) hit.style.zIndex = z;
    }
    const tag = targets.tags[o.slug];
    if (tag) {
      tag.style.transform = `translate3d(${((r.l + r.r) / 2).toFixed(1)}px, ${(r.b + 6).toFixed(1)}px, 0) translate(-50%, 0)`;
      tag.style.opacity = (overview * (1 - s.dim) * (hot && st.hover ? 0 : 1)).toFixed(3);
    }
    if (hot && st.hover && targets.label) placeLabel(targets.label, r, w);
  });

  // His card stands on the bench's front edge, wherever the crane has put it.
  v.set(0, 0, 3.05).project(camera);
  card.x = (v.x * 0.5 + 0.5) * w;
  card.y = (-v.y * 0.5 + 0.5) * h;
  card.tour = tour.w;
  card.ok = true;

  if (moving) bench.requestRender();
}

function Rig({ targets, objects, cardRef }: { targets: BenchTargets; objects: Live[]; cardRef: RefObject<CardPoint> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const focusRef = useRef<Focus>({ v: 0, slug: null, par: { x: 0, y: 0, vx: 0, vy: 0 } });
  useFrame((_, delta) => stepRig(camera, size.width, size.height, objects, targets, cardRef.current, focusRef.current, delta));
  return null;
}

function Objects({ models, targets, cardRef }: { models: Map<ProjectSlug, BuiltObject>; targets: BenchTargets; cardRef: RefObject<CardPoint> }) {
  const reg = useRef(new Map<ProjectSlug, Live>());
  const [live, setLive] = useState<Live[]>([]);
  const onLive = useCallback((o: Live) => {
    reg.current.set(o.slug, o);
    if (reg.current.size === SLUGS.length) {
      setLive(SLUGS.map((s) => reg.current.get(s)!));
      bench.requestRender();
    }
  }, []);
  return (
    <>
      {SLUGS.map((s) => (
        <BenchObject key={s} slug={s} built={models.get(s)!} onLive={onLive} />
      ))}
      {live.length > 0 && <Rig targets={targets} objects={live} cardRef={cardRef} />}
    </>
  );
}

type Rest = { cx: number; bottom: number };

/** Draws the bench, then the stickers on top with their own camera, and stands his card on the bench. */
function drawLayers(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, stickerScene: THREE.Scene, stickerCam: THREE.Camera, targets: BenchTargets, card: CardPoint, rest: Rest | null, w: number, h: number) {
  const p = STILL ? 1 : bench.get().crane;
  stickerScene.visible = !STILL && p < 0.32;
  gl.autoClear = false;
  gl.clear();
  gl.render(scene, camera);
  if (stickerScene.visible) {
    gl.clearDepth();
    gl.render(stickerScene, stickerCam);
  }
  // The card (a DOM element) stands on the projected front edge, shrinking as the crane rises.
  const c = targets.card;
  if (!c || !rest || !card.ok) return;
  // It shrinks early in the crane, so it never stands in front of the projects as they arrive.
  const s = THREE.MathUtils.lerp(1, 0.26, smooth(0, 0.55, p));
  const blend = smooth(0, 0.22, p);
  // He rides the bench's front edge up, then steps off to the bottom-right corner, where he
  // watches the bench (and, on the tour, the project in focus) without covering any of it.
  // (the card layer is inset-0 in the hero, the canvas's own box: its size, without reading layout)
  const corner = Math.max(card.tour, smooth(0.55, 0.95, p));
  // Phones have no free corner: he steps out once the crane is up, and the bench has the screen.
  const gone = w / h < 0.75 ? smooth(0.3, 0.55, p) : 0;
  const op = gone > 0 ? (1 - gone).toFixed(3) : "";
  if (c.style.opacity !== op) c.style.opacity = op;
  const tx = THREE.MathUtils.lerp(card.x, w - 96, corner);
  const ty = THREE.MathUtils.lerp(card.y, h - 14, corner);
  const dx = (tx - rest.cx) * blend;
  const dy = (ty - rest.bottom) * blend;
  c.style.transformOrigin = `${rest.cx.toFixed(1)}px ${rest.bottom.toFixed(1)}px`;
  c.style.transform = p <= 0.0005 ? "" : `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
}

function fitCamera(cam: THREE.PerspectiveCamera, w: number, h: number) {
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}

/** Where his card stands at rest (its bottom centre, in the hero's pixels), measured untransformed. */
function measureRest(targets: BenchTargets, hero: HTMLElement | null): Rest | null {
  const c = targets.card;
  const f = targets.fig;
  if (!c || !f || !hero) return null;
  const prev = c.style.transform;
  c.style.transform = "";
  const r = f.getBoundingClientRect();
  const hr = hero.getBoundingClientRect();
  c.style.transform = prev;
  return { cx: r.left + r.width / 2 - hr.left, bottom: r.bottom - hr.top - r.height * 0.02 };
}

function Layers({ stickerScene, stickerCam, cardRef, targets, restRef }: { stickerScene: THREE.Scene; stickerCam: THREE.PerspectiveCamera; cardRef: RefObject<CardPoint>; targets: BenchTargets; restRef: RefObject<Rest | null> }) {
  const size = useThree((s) => s.size);
  useEffect(() => fitCamera(stickerCam, size.width, size.height), [size, stickerCam]);
  useFrame(({ gl, scene, camera }) => drawLayers(gl, scene, camera, stickerScene, stickerCam, targets, cardRef.current, restRef.current, size.width, size.height), 1);
  return null;
}

export default function BenchCanvas({ hero, targets, onReady, onLost }: { hero: RefObject<HTMLElement | null>; targets: BenchTargets; onReady?: () => void; onLost?: () => void }) {
  const state = useRef<RootState | null>(null);
  const live = useRef(true);
  const dirty = useRef(true);
  const compiled = useRef(false);
  const cardRef = useRef<CardPoint>({ x: 0, y: 0, ok: false, tour: 0 });
  const restRef = useRef<Rest | null>(null);
  const stickerScene = useMemo(() => new THREE.Scene(), []);
  const stickerCam = useMemo(() => new THREE.PerspectiveCamera(30, 1, 1, 10000), []);
  const specs = useStickerSpecs(hero, true);
  const motions = useStickerMotions(specs);
  const canvasRect = useRef<DOMRect | null>(null);
  const [shown, setShown] = useState(false);
  const models = useModels();
  const [dpr, setDpr] = useState(() => crispDpr(window.innerWidth, window.innerHeight));
  useStickerHandover(hero, shown);

  // The shared materials go with this canvas (they would otherwise keep the old page alive).
  useEffect(
    () => () => {
      state.current = null; // stops a warm-up still in progress
      releaseMaterials();
      releaseStudio();
    },
    [],
  );

  // One loop: GSAP's ticker (after Lenis and ScrollTrigger) draws the bench when it has been asked to.
  useEffect(() => {
    const ask = () => (dirty.current = true);
    bench.setRenderer(ask);
    let beat = 0;
    const tick = () => {
      // With nothing else moving, the performing objects ask for every second frame (30 a second).
      if (LIVELY && bench.get().crane > 0.4 && ++beat % 2 === 0) dirty.current = true;
      if (!dirty.current || !live.current || !state.current || !compiled.current) return;
      dirty.current = false;
      advance(performance.now(), false, state.current);
    };
    gsap.ticker.add(tick);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        pointerN.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointerN.y = (e.clientY / window.innerHeight) * 2 - 1;
      }
      // Redraw only where something follows the pointer: the stickers (early in the crane) and
      // the overview's lean (late in the crane, before the tour takes the camera).
      const st = bench.get();
      if (st.crane < 0.32 || (st.crane > 0.85 && tourFrame(st.step, N).w < 1)) ask();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      gsap.ticker.remove(tick);
      bench.setRenderer(null);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  // Only while the hero is on screen.
  useEffect(() => {
    const el = hero.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      live.current = e.isIntersecting;
      if (e.isIntersecting) dirty.current = true;
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hero]);

  // Where his card stands at rest, re-measured when the hero's size changes.
  useEffect(() => {
    const measure = () => {
      restRef.current = measureRest(targets, hero.current);
      dirty.current = true;
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (hero.current) ro.observe(hero.current);
    return () => ro.disconnect();
  }, [hero, targets]);

  return (
    <div aria-hidden="true" className="bench-canvas pointer-events-none absolute inset-0 z-[2]" data-shown={shown ? "" : undefined}>
      {models && <Canvas
        resize={STEADY}
        shadows="percentage"
        frameloop="never"
        dpr={dpr}
        camera={{ fov: 30, near: 0.5, far: 80, position: [0, 1, 16] }}
        gl={{ alpha: true, antialias: true, powerPreference: chip() }}
        style={{ pointerEvents: "none" }}
        onCreated={(s) => {
          state.current = s;
          s.gl.setClearColor(0x000000, 0);
          // If the GPU drops the context, the bench steps aside for its poster (Bench.tsx).
          s.gl.domElement.addEventListener("webglcontextlost", (ev) => {
            ev.preventDefault();
            onLost?.();
          });
          if (STILL) document.documentElement.dataset.benchStill = STILL;
          dirty.current = true;
          // Every shader compiles in parallel, off the main thread, before the first frame: on a
          // cold first visit a synchronous compile froze the page for about a second. Hidden
          // objects (the projects arrive with the crane) are shown just for the call, so they
          // don't compile later, mid-scroll. The canvas fades in over its poster once it's ready.
          const ready = () => {
            compiled.current = true;
            dirty.current = true;
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                setShown(true);
                onReady?.();
              }),
            );
          };
          requestAnimationFrame(() => {
            const hidden: THREE.Object3D[] = [];
            const reveal = (o: THREE.Object3D) => o.traverse((n) => !n.visible && (hidden.push(n), (n.visible = true)));
            reveal(s.scene);
            reveal(stickerScene);
            const jobs = [s.gl.compileAsync(s.scene, s.camera), s.gl.compileAsync(stickerScene, stickerCam)];
            for (const n of hidden) n.visible = false;
            // Sharp by default; a GPU that can't keep up is found out here, before anything shows,
            // by timing three real frames of the whole bench (reading a pixel back waits for the GPU).
            // One piece per quiet moment: in one go this froze the page just as people start to scroll.
            const probe = async () => {
              const ctx = s.gl.getContext();
              const px = new Uint8Array(4);
              const solid = s.scene.children.filter((o) => {
                let light = false;
                o.traverse((n) => (light ||= (n as THREE.Light).isLight === true));
                return !light; // lights stay on: a different set of lights would compile every shader again
              });
              /** Renders with only these showing (nothing culled, so all of it reaches the GPU), then puts everything back. */
              const pass = (show: THREE.Object3D[], timed = false) => {
                const was = new Map<THREE.Object3D, boolean>();
                const cull: THREE.Object3D[] = [];
                for (const o of solid) {
                  was.set(o, o.visible);
                  o.visible = show.includes(o);
                }
                for (const o of show)
                  o.traverse((n) => {
                    if (!was.has(n)) was.set(n, n.visible);
                    n.visible = true;
                    if (!n.frustumCulled) return;
                    cull.push(n);
                    n.frustumCulled = false;
                  });
                const t0 = performance.now();
                s.gl.render(s.scene, s.camera);
                if (timed) ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); // waits for the GPU
                const ms = performance.now() - t0;
                was.forEach((v, o) => (o.visible = v));
                cull.forEach((n) => (n.frustumCulled = true));
                return ms;
              };
              for (const o of solid) {
                await breathe();
                if (state.current !== s) return;
                pass([o]);
              }
              const times: number[] = [];
              for (let i = 0; i < 3; i++) {
                await breathe();
                if (state.current !== s) return;
                times.push(pass(solid, true));
              }
              // Far too slow to be worth watching (a very old phone): the poster and the list instead.
              if (Math.min(...times) > 120) return onLost?.();
              if (Math.min(...times) > 15) setDpr((d) => Math.max(1.5, d * 0.65)); // never below the old cap
              ready();
            };
            Promise.all(jobs).then(probe, ready);
            // Upload the objects' screen textures while idle, not on the frame each object first
            // appears (on a phone that first appearance cost a 250 ms frame mid-crane). The
            // screenshots arrive over the network, so look again a little later for late ones.
            const done = new Set<THREE.Texture>();
            const upload = () =>
              s.scene.traverse((n) => {
                const m = (n as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
                const t = m && !Array.isArray(m) ? m.map : null;
                if (t && t.image && !done.has(t)) {
                  done.add(t);
                  queue.push(t);
                }
              });
            const queue: THREE.Texture[] = [];
            const drain = async () => {
              upload();
              for (let t = queue.shift(); t; t = queue.shift()) {
                await breathe();
                if (state.current === s) s.gl.initTexture(t);
              }
            };
            window.setTimeout(drain, 300);
            window.setTimeout(drain, 2000);
          });
        }}
      >
        <StudioLights area={BENCH_AREA} mapSize={window.innerWidth < 768 ? 3072 : 4096} />
        <Table />
        <Objects models={models} targets={targets} cardRef={cardRef} />
        <Layers stickerScene={stickerScene} stickerCam={stickerCam} cardRef={cardRef} targets={targets} restRef={restRef} />
        {specs &&
          hero.current &&
          createPortal(
            <StickerInvalidate.Provider value={() => (dirty.current = true)}>
              <StickerContent hero={hero.current} specs={specs} motions={motions} canvasRect={canvasRect} live={live} />
            </StickerInvalidate.Provider>,
            stickerScene,
            { camera: stickerCam },
          )}
      </Canvas>}
    </div>
  );
}
