import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ProjectSlug } from "@/content/projects";
import recorded from "@/components/worlds/infinos-app/recorded.json";
import { CREAM, INK } from "./toon";

/**
 * THE SEVEN OBJECTS ON THE BENCH, built in code.
 *
 * Each is a small scene, a designer-toy version of the project: a hero object with real detail
 * and one or two supporting pieces that say what it does.
 *   RAYA                a laptop running RAYA, and its voice: a glowing orb in two rings
 *   ESP32               the board wired to a relay and a lit bulb, and the spoken line that did it
 *   INFINOS             the medical cold bag: zip, handles, pocket, its temperature display
 *   INFINOS Telemetry   the dashboard, the phone app beside it, the sensor sending
 *   Brain Matrix        a mannequin head wearing the EEG band, wired to its amplifier
 *   SIMPLEIN School     the portal on a monitor, books, a mortarboard, a report card
 *   AI 3D Studio        a camera, the photos it took, and the faceted model on a turntable
 * Illustrations, never models of real hardware. Each keeps its project's own world colours, plus
 * cream and ink. Screens show only real things (the project's real screenshot, its recorded
 * readings) or small drawn labels.
 *
 * Parts marked `line: false` are details (keys, pins, wires, LEDs) that carry no ink outline of
 * their own; a colour written "glow:#…" is lit from inside (toon.ts).
 *
 * Units are free: build.ts scales every object to the same footprint and height on its coaster.
 */

export type Part = { geo: THREE.BufferGeometry; color: string; at?: [number, number, number]; rot?: [number, number, number]; line?: boolean };
export type Screen = { w: number; h: number; at: [number, number, number]; rot?: [number, number, number]; src: string | (() => HTMLCanvasElement) };
export type ObjectSpec = { parts: Part[]; screens: Screen[]; foot: [number, number]; height: number };

type V3 = [number, number, number];

/* ───────────────────────── a small modelling kit ───────────────────────── */

const rbox = (w: number, h: number, d: number, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
const cyl = (rt: number, rb: number, h: number, seg = 28) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sph = (r: number, ws = 24, hs = 16) => new THREE.SphereGeometry(r, ws, hs);
const torus = (R: number, r: number, arc = Math.PI * 2, seg = 48) => new THREE.TorusGeometry(R, r, 10, seg, arc);
const lathe = (pts: [number, number][], seg = 36) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const tube = (pts: V3[], r: number, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8, false);
const ellipsoid = (rx: number, ry: number, rz: number) => sph(1, 20, 14).scale(rx, ry, rz);

/** A point d in front of a turned part's face: where its screen goes, so the screen turns with it. */
function face(at: V3, rot: V3, d: number): V3 {
  const v = new THREE.Vector3(0, 0, d).applyEuler(new THREE.Euler(...rot));
  return [at[0] + v.x, at[1] + v.y, at[2] + v.z];
}

/** Many copies of one small shape, merged into one geometry (keys, pins, teeth). */
function many(make: () => THREE.BufferGeometry, places: V3[]) {
  const gs = places.map((p) => {
    const g = make();
    g.translate(...p);
    return g.index ? g.toNonIndexed() : g;
  });
  const out = mergeGeometries(gs)!;
  gs.forEach((g) => g.dispose());
  return out;
}
const range = (n: number, from: number, step: number) => Array.from({ length: n }, (_, i) => from + i * step);

/** A real screenshot, through Next's image optimiser (small WebP, cached). Quality must be 75:
 *  production only serves the configured qualities, and anything else is a 400. */
const shot = (src: string) => `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`;

/** A small drawn label for a screen or a sign. */
function label(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  return () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!, w, h);
    return c;
  };
}
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";

/** INFINOS Telemetry's screen: its recorded readings (Field 1 and Field 2), plotted in its own colours. */
function plot(g: CanvasRenderingContext2D, w: number, h: number, pad: number, lw: number, title: string | null) {
  g.fillStyle = "#120A0F";
  g.fillRect(0, 0, w, h);
  const rows = recorded.rows as [number, number, number][];
  const t1 = rows[rows.length - 1][0];
  const top = title ? pad * 2.2 : pad;
  const x = (t: number) => pad + (t / t1) * (w - pad * 2);
  const y = (v: number) => h - pad - ((v - 5) / 25) * (h - pad - top);
  g.strokeStyle = "rgba(242,233,221,.12)";
  g.lineWidth = 1;
  for (let v = 5; v <= 30; v += 5) {
    g.beginPath();
    g.moveTo(pad, y(v));
    g.lineTo(w - pad, y(v));
    g.stroke();
  }
  ([[1, "#5FB8A0"], [2, "#FFB26B"]] as const).forEach(([k, col]) => {
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.lineJoin = "round";
    g.beginPath();
    rows.forEach((r, i) => (i ? g.lineTo(x(r[0]), y(r[k])) : g.moveTo(x(r[0]), y(r[k]))));
    g.stroke();
  });
  if (title) {
    g.fillStyle = "#F2E9DD";
    g.font = `600 ${Math.round(pad * 0.9)}px ${MONO}`;
    g.fillText(title, pad, pad * 1.45);
  }
}

/* ───────────────────────── the objects ───────────────────────── */

export const OBJECTS: Record<ProjectSlug, () => ObjectSpec> = {
  // RAYA: a laptop running RAYA, and RAYA's voice beside it, a glowing orb in two rings.
  "raya-assistant": () => {
    const SILVER = "#CFCCD3";
    const lid = -0.3; // the lid's tilt back, radians
    const up: V3 = [0, Math.cos(lid), Math.sin(lid)];
    const fwd: V3 = [0, -Math.sin(lid), Math.cos(lid)];
    const hinge: V3 = [0, 0.11, -0.74];
    const along = (a: number, b: number): V3 => [0, hinge[1] + up[1] * a + fwd[1] * b, hinge[2] + up[2] * a + fwd[2] * b];
    const keys: V3[] = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) keys.push([-0.84 + c * 0.14, 0, -0.43 + r * 0.14]);
    return {
      parts: [
        { geo: rbox(2.2, 0.11, 1.5, 0.05), color: SILVER, at: [0, 0.055, 0] },
        { geo: rbox(1.96, 0.02, 0.66, 0.01), color: "#3A3640", at: [0, 0.112, -0.22], line: false },
        { geo: many(() => rbox(0.115, 0.035, 0.115, 0.02, 1), keys), color: "#56515D", at: [0, 0.13, 0], line: false },
        { geo: rbox(0.9, 0.035, 0.115, 0.02, 1), color: "#56515D", at: [0, 0.13, 0.13], line: false },
        { geo: rbox(0.66, 0.012, 0.38, 0.03), color: "#BDB9C2", at: [0, 0.114, 0.47], line: false },
        { geo: cyl(0.045, 0.045, 1.7, 16).rotateZ(Math.PI / 2), color: "#9E9AA3", at: hinge },
        { geo: rbox(2.2, 1.44, 0.07, 0.05), color: SILVER, at: along(0.72, 0), rot: [lid, 0, 0] },
        { geo: rbox(2.08, 1.32, 0.02, 0.03), color: "#1E1B22", at: along(0.74, 0.04), rot: [lid, 0, 0], line: false },
        // RAYA's voice: a base, the orb, two rings
        { geo: cyl(0.3, 0.34, 0.1), color: SILVER, at: [1.55, 0.05, 0.35] },
        { geo: torus(0.24, 0.025), color: "glow:#FFB26B", at: [1.55, 0.105, 0.35], rot: [Math.PI / 2, 0, 0], line: false },
        { geo: sph(0.24), color: "glow:#FFC98E", at: [1.55, 0.62, 0.35] },
        { geo: torus(0.4, 0.022), color: "#FFB26B", at: [1.55, 0.62, 0.35], rot: [1.25, 0.3, 0], line: false },
        { geo: torus(0.36, 0.018), color: CREAM, at: [1.55, 0.62, 0.35], rot: [1.9, -0.5, 0.4], line: false },
      ],
      screens: [{ w: 2.0, h: 1.24, at: along(0.75, 0.052), rot: [lid, 0, 0], src: shot("/work/raya.jpg") }],
      foot: [3.0, 1.6],
      height: 1.45,
    };
  },

  // ESP32 home automation, live through RAYA: the board, wired to a relay that has switched a
  // bulb on, and a speech bubble with the spoken line that did it.
  "esp32-home-automation": () => {
    const PCB = "#2F7F6C";
    const pins = (z: number): V3[] => range(15, -0.63, 0.09).map((x) => [x, 0, z]);
    return {
      parts: [
        // the board
        { geo: rbox(1.5, 0.06, 0.74, 0.02), color: PCB, at: [-0.55, 0.03, 0.3] },
        { geo: rbox(0.52, 0.07, 0.44, 0.015), color: "#D9D5CE", at: [-0.88, 0.095, 0.3] },
        { geo: rbox(0.2, 0.015, 0.44, 0.005), color: "#1F5A4C", at: [-1.24, 0.068, 0.3], line: false },
        { geo: tube([[-1.3, 0.08, 0.14], [-1.2, 0.08, 0.2], [-1.3, 0.08, 0.27], [-1.2, 0.08, 0.34], [-1.3, 0.08, 0.41], [-1.2, 0.08, 0.46]], 0.012), color: "#E3BE62", line: false },
        { geo: rbox(1.36, 0.06, 0.08, 0.01), color: "#1E1A18", at: [-0.55, 0.09, 0.0], line: false },
        { geo: rbox(1.36, 0.06, 0.08, 0.01), color: "#1E1A18", at: [-0.55, 0.09, 0.6], line: false },
        { geo: many(() => new THREE.BoxGeometry(0.022, 0.1, 0.022), [...pins(0), ...pins(0.6)]), color: "#E3BE62", at: [-0.55, 0.15, 0], line: false },
        { geo: rbox(0.16, 0.07, 0.2, 0.02), color: "#C9C5BE", at: [0.24, 0.095, 0.3], line: false },
        { geo: many(() => cyl(0.04, 0.04, 0.04, 14), [[0, 0, -0.14], [0, 0, 0.14]]), color: "#1E1A18", at: [-0.2, 0.08, 0.3], line: false },
        { geo: rbox(0.1, 0.03, 0.06, 0.01), color: "glow:#FF5A3C", at: [-0.42, 0.075, 0.3], line: false },
        { geo: rbox(0.1, 0.03, 0.06, 0.01), color: "glow:#7BE0B8", at: [-0.42, 0.075, 0.42], line: false },
        // the relay module
        { geo: rbox(0.6, 0.05, 0.5, 0.02), color: "#2A5C9A", at: [0.62, 0.025, -0.35] },
        { geo: rbox(0.34, 0.3, 0.3, 0.03), color: "#3D74BA", at: [0.56, 0.2, -0.38] },
        { geo: rbox(0.14, 0.12, 0.42, 0.02), color: "#2E8C5A", at: [0.86, 0.1, -0.35] },
        { geo: many(() => cyl(0.03, 0.03, 0.02, 10), [[0, 0, -0.13], [0, 0, 0], [0, 0, 0.13]]), color: "#D9D5CE", at: [0.86, 0.17, -0.35], line: false },
        // wires: board → relay (signal, ground, power), relay → lamp
        { geo: tube([[-0.2, 0.17, 0.0], [0.0, 0.42, -0.1], [0.3, 0.3, -0.3], [0.42, 0.1, -0.3]], 0.02), color: "#E8C34A", line: false },
        { geo: tube([[-0.29, 0.17, 0.0], [-0.05, 0.36, -0.2], [0.3, 0.26, -0.4], [0.42, 0.1, -0.4]], 0.02), color: INK, line: false },
        { geo: tube([[-0.38, 0.17, 0.0], [-0.1, 0.3, -0.3], [0.3, 0.22, -0.5], [0.42, 0.1, -0.5]], 0.02), color: "#D9483B", line: false },
        { geo: tube([[0.93, 0.12, -0.35], [1.15, 0.05, -0.3], [1.32, 0.04, -0.1], [1.45, 0.05, 0.05]], 0.032), color: "#2A2420", line: false },
        // the lamp: a socket, the screw base, the lit bulb, and its light
        { geo: cyl(0.26, 0.3, 0.08), color: "#2A2420", at: [1.45, 0.04, 0.12] },
        { geo: lathe([[0.15, 0], [0.15, 0.04], [0.135, 0.05], [0.15, 0.08], [0.135, 0.1], [0.15, 0.13], [0.135, 0.15], [0.15, 0.18], [0.12, 0.2], [0, 0.2]]), color: "#CFCAC2", at: [1.45, 0.08, 0.12] },
        { geo: lathe([[0, 0], [0.12, 0.01], [0.15, 0.08], [0.2, 0.2], [0.3, 0.36], [0.33, 0.5], [0.3, 0.63], [0.2, 0.71], [0, 0.74]]), color: "glow:#FFE7A1", at: [1.45, 0.27, 0.12] },
        {
          geo: many(
            () => rbox(0.05, 0.16, 0.05, 0.02, 1),
            [0, 1, 2, 3, 4, 5, 6].map((i): V3 => {
              const a = Math.PI * (0.05 + (i / 6) * 0.9);
              return [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0];
            }),
          ),
          color: "glow:#FFD86B",
          at: [1.45, 0.68, 0.12],
          line: false,
        },
        // the speech bubble
        { geo: rbox(1.1, 0.46, 0.05, 0.12), color: CREAM, at: [-0.6, 1.12, -0.5] },
        { geo: new THREE.ConeGeometry(0.1, 0.22, 3).rotateZ(Math.PI * 0.85), color: CREAM, at: [-0.35, 0.86, -0.5] },
        { geo: cyl(0.025, 0.025, 0.86, 10), color: "#2A2420", at: [-0.6, 0.45, -0.52], line: false },
        { geo: cyl(0.12, 0.14, 0.04), color: "#2A2420", at: [-0.6, 0.02, -0.52] },
      ],
      screens: [
        {
          w: 1.0,
          h: 0.38,
          at: [-0.6, 1.12, -0.47],
          src: label(600, 228, (g, w, h) => {
            g.fillStyle = CREAM;
            g.fillRect(0, 0, w, h);
            g.fillStyle = INK;
            g.font = `800 64px ${SANS}`;
            g.fillText("“RAYA, lights on.”", 26, 104);
            g.fillStyle = "#2F7F6C";
            g.beginPath();
            g.arc(40, 168, 11, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = "#3F3A36";
            g.font = `600 34px ${MONO}`;
            g.fillText("LIVE · RELAY 1 ON", 62, 180);
          }),
        },
      ],
      foot: [3.0, 1.4],
      height: 1.4,
    };
  },

  // INFINOS: the medical cold bag, zipped, two handles, a front pocket with its temperature display.
  "infinos-website": () => {
    const RED = "#B8322B";
    const DEEP = "#8E241F";
    const teeth: V3[] = range(26, -0.72, 0.058).flatMap((x): V3[] => [[x, 0, 0.475], [x, 0, -0.475]]);
    return {
      parts: [
        { geo: rbox(1.62, 1.18, 0.96, 0.24), color: RED, at: [0, 0.66, 0] },
        { geo: rbox(1.66, 0.12, 1.0, 0.05), color: DEEP, at: [0, 0.06, 0] },
        { geo: rbox(1.66, 0.06, 1.0, 0.03), color: "#2A1A18", at: [0, 1.03, 0], line: false },
        { geo: many(() => new THREE.BoxGeometry(0.03, 0.03, 0.03), teeth), color: "#D9D5CE", at: [0, 1.065, 0], line: false },
        { geo: rbox(0.08, 0.16, 0.04, 0.015), color: "#D9D5CE", at: [0.52, 0.96, 0.51], line: false },
        // the pocket and its display
        { geo: rbox(1.16, 0.62, 0.16, 0.1), color: DEEP, at: [0, 0.48, 0.5] },
        { geo: rbox(0.62, 0.26, 0.04, 0.04), color: "#1A1216", at: [0, 0.56, 0.585], line: false },
        // the medical cross
        { geo: rbox(0.26, 0.08, 0.03, 0.01), color: CREAM, at: [-0.52, 0.86, 0.485], line: false },
        { geo: rbox(0.08, 0.26, 0.03, 0.01), color: CREAM, at: [-0.52, 0.86, 0.485], line: false },
        // handles, front and back, and the side buckles
        { geo: tube([[-0.36, 1.08, 0.2], [-0.3, 1.42, 0.2], [0, 1.52, 0.2], [0.3, 1.42, 0.2], [0.36, 1.08, 0.2]], 0.05), color: "#2A1A18" },
        { geo: tube([[-0.36, 1.08, -0.2], [-0.3, 1.42, -0.2], [0, 1.52, -0.2], [0.3, 1.42, -0.2], [0.36, 1.08, -0.2]], 0.05), color: "#2A1A18" },
        { geo: rbox(0.06, 0.24, 0.2, 0.02), color: "#2A1A18", at: [-0.83, 0.7, 0], line: false },
        { geo: rbox(0.06, 0.24, 0.2, 0.02), color: "#2A1A18", at: [0.83, 0.7, 0], line: false },
        // a sample vial lying beside it, in the second zone's teal
        { geo: cyl(0.07, 0.07, 0.42, 16).rotateZ(Math.PI / 2), color: "#BFE6DA", at: [1.25, 0.07, 0.45] },
        { geo: cyl(0.085, 0.085, 0.12, 16).rotateZ(Math.PI / 2), color: "#5FB8A0", at: [1.5, 0.085, 0.45] },
      ],
      screens: [
        {
          w: 0.56,
          h: 0.2,
          at: [0, 0.56, 0.607],
          src: label(336, 120, (g, w, h) => {
            g.fillStyle = "#1A1216";
            g.fillRect(0, 0, w, h);
            g.fillStyle = "#7BE0C4";
            g.font = `700 64px ${MONO}`;
            g.fillText("4.2°C", 22, 84);
            g.fillStyle = "#FFB26B";
            g.beginPath();
            g.arc(w - 34, h / 2, 12, 0, Math.PI * 2);
            g.fill();
          }),
        },
      ],
      foot: [2.1, 1.0],
      height: 1.6,
    };
  },

  // INFINOS Telemetry: the dashboard of recorded readings, the phone app beside it, the sensor sending.
  "infinos-app": () => {
    const FRAME = "#2A2228";
    const MON: V3 = [0, 1.0, -0.2];
    const MON_R: V3 = [-0.1, 0, 0];
    const PHONE: V3 = [1.2, 0.5, 0.32];
    const PHONE_R: V3 = [-0.32, -0.35, 0];
    return {
      parts: [
        { geo: rbox(1.9, 1.2, 0.08, 0.05), color: FRAME, at: MON, rot: MON_R },
        { geo: rbox(0.16, 0.5, 0.1, 0.03), color: FRAME, at: [0, 0.3, -0.28] },
        { geo: cyl(0.42, 0.46, 0.06), color: FRAME, at: [0, 0.03, -0.25] },
        // the phone, leaning on a little stand
        { geo: rbox(0.5, 0.96, 0.06, 0.08), color: FRAME, at: PHONE, rot: PHONE_R },
        { geo: rbox(0.5, 0.08, 0.3, 0.03), color: "#5FB8A0", at: [1.22, 0.04, 0.42], rot: [0, -0.35, 0] },
        // the sensor puck, its antenna, and the signal it sends
        { geo: cyl(0.27, 0.29, 0.16), color: "#5FB8A0", at: [-1.2, 0.08, 0.42] },
        { geo: torus(0.2, 0.02), color: "glow:#9BF0D2", at: [-1.2, 0.165, 0.42], rot: [Math.PI / 2, 0, 0], line: false },
        { geo: cyl(0.02, 0.02, 0.34, 8), color: "#2A2228", at: [-1.05, 0.32, 0.36], line: false },
        { geo: sph(0.04, 10, 8), color: "glow:#FFB26B", at: [-1.05, 0.5, 0.36], line: false },
        ...[0.16, 0.27, 0.38].map((r): Part => ({ geo: torus(r, 0.016, Math.PI / 2, 20), color: "glow:#9BF0D2", at: [-1.05, 0.5, 0.36], rot: [0, 0, Math.PI / 4], line: false })),
      ],
      screens: [
        { w: 1.76, h: 1.06, at: face(MON, MON_R, 0.045), rot: MON_R, src: label(640, 384, (g, w, h) => plot(g, w, h, 30, 6, "RECORDED DATA · REPLAYED")) },
        {
          w: 0.42,
          h: 0.84,
          at: face(PHONE, PHONE_R, 0.035),
          rot: PHONE_R,
          src: label(220, 440, (g, w, h) => {
            g.fillStyle = "#120A0F";
            g.fillRect(0, 0, w, h);
            g.fillStyle = "#A8968C";
            g.font = `600 18px ${MONO}`;
            g.fillText("ZONE A", 20, 46);
            g.fillStyle = "#7BE0C4";
            g.font = `800 56px ${SANS}`;
            g.fillText("4.6°", 18, 108);
            g.save();
            g.translate(0, 150);
            plot(g, w, 170, 14, 4, null);
            g.restore();
            g.fillStyle = "#5FB8A0";
            g.fillRect(20, 360, w - 40, 44);
            g.fillStyle = "#120A0F";
            g.font = `700 20px ${SANS}`;
            g.fillText("All bags OK", 40, 389);
          }),
        },
      ],
      foot: [3.0, 1.3],
      height: 1.6,
    };
  },

  // Brain Matrix: a mannequin head wearing the EEG band, its leads running to the amplifier,
  // and a small screen of the waves.
  "brain-matrix": () => {
    const SKIN = "#EFE6D6";
    const BAND = "#7A2430";
    const TEAL = "#3F8F7C";
    const HY = 0.18; // the head's base, on its plinth
    const TAB: V3 = [1.05, 0.3, 0.45];
    const TAB_R: V3 = [-0.35, -0.3, 0];
    const electrodes: V3[] = [-1.1, -0.55, 0, 0.55, 1.1].map((a): V3 => [Math.sin(a) * 0.47, HY + 1.0, Math.cos(a) * 0.47]);
    return {
      parts: [
        { geo: cyl(0.5, 0.58, 0.18), color: TEAL, at: [0, 0.09, 0] },
        {
          geo: lathe([[0.34, 0], [0.3, 0.1], [0.21, 0.3], [0.22, 0.42], [0.34, 0.56], [0.43, 0.74], [0.46, 0.92], [0.45, 1.08], [0.4, 1.22], [0.3, 1.34], [0.16, 1.41], [0, 1.43]], 40),
          color: SKIN,
          at: [0, HY, 0],
        },
        { geo: ellipsoid(0.06, 0.11, 0.08), color: SKIN, at: [-0.45, HY + 0.86, 0], line: false },
        { geo: ellipsoid(0.06, 0.11, 0.08), color: SKIN, at: [0.45, HY + 0.86, 0], line: false },
        { geo: ellipsoid(0.05, 0.09, 0.07), color: SKIN, at: [0, HY + 0.82, 0.45], line: false },
        // the band round the head and the strap over the crown
        { geo: torus(0.475, 0.055, Math.PI * 2, 56), color: BAND, at: [0, HY + 1.0, 0], rot: [Math.PI / 2, 0, 0] },
        { geo: torus(0.43, 0.045, Math.PI, 40), color: BAND, at: [0, HY + 1.0, 0], rot: [0, Math.PI / 2, 0] },
        { geo: many(() => cyl(0.075, 0.075, 0.07, 18).rotateX(Math.PI / 2), electrodes.map(([x, , z]): V3 => [x * 1.08, 0, z * 1.08])), color: "#E3BE62", at: [0, HY + 1.0, 0], line: false },
        // leads to the amplifier
        { geo: tube([[0.42, HY + 0.98, -0.2], [0.62, HY + 0.6, -0.42], [0.85, 0.3, -0.45], [1.05, 0.14, -0.3]], 0.018), color: INK, line: false },
        { geo: tube([[0.3, HY + 0.98, -0.36], [0.55, HY + 0.5, -0.55], [0.9, 0.25, -0.55], [1.12, 0.14, -0.38]], 0.018), color: BAND, line: false },
        { geo: rbox(0.56, 0.22, 0.4, 0.05), color: "#2A2228", at: [1.18, 0.11, -0.3] },
        { geo: many(() => rbox(0.05, 0.03, 0.03, 0.01, 1), [[-0.12, 0, 0], [0, 0, 0], [0.12, 0, 0]]), color: "glow:#9BF0D2", at: [1.18, 0.16, -0.095], line: false },
        // the little screen of waves, propped up in front
        { geo: rbox(0.78, 0.5, 0.05, 0.04), color: "#2A2228", at: TAB, rot: TAB_R },
        { geo: rbox(0.5, 0.06, 0.24, 0.02), color: TEAL, at: [1.05, 0.03, 0.56], rot: [0, -0.3, 0] },
      ],
      screens: [
        {
          w: 0.7,
          h: 0.42,
          at: face(TAB, TAB_R, 0.03),
          rot: TAB_R,
          src: label(420, 252, (g, w, h) => {
            g.fillStyle = "#16100F";
            g.fillRect(0, 0, w, h);
            const cols = ["#F2E9DD", "#5FB8A0", "#C9566A", "#E3BE62"];
            cols.forEach((col, k) => {
              g.strokeStyle = col;
              g.lineWidth = 3;
              g.beginPath();
              for (let x = 0; x <= w - 24; x += 4) {
                const t = x / 24;
                const v = Math.sin(t * (1.3 + k * 0.4) + k) * 9 + Math.sin(t * 4.1 + k * 2) * 5 + (k === 2 && x > 220 && x < 250 ? -22 : 0);
                const y = 44 + k * 54 + v;
                if (x) g.lineTo(12 + x, y);
                else g.moveTo(12, y);
              }
              g.stroke();
            });
          }),
        },
      ],
      foot: [2.3, 1.4],
      height: 1.7,
    };
  },

  // SIMPLEIN School: its real portal on a monitor, a stack of books with a mortarboard, a report card.
  "simplein-school": () => {
    const RUST = "#B5573A";
    const TEAL = "#3F8F7C";
    const MON: V3 = [0.2, 1.0, -0.3];
    const MON_R: V3 = [-0.12, 0, 0];
    const book = (w: number, h: number, d: number, cover: string, y: number, turn: number): Part[] => [
      { geo: rbox(w, h, d, 0.03), color: cover, at: [-1.25, y, 0.3], rot: [0, turn, 0] },
      { geo: rbox(w - 0.06, h * 0.7, d - 0.02, 0.01), color: CREAM, at: [-1.22, y, 0.31], rot: [0, turn, 0], line: false },
    ];
    return {
      parts: [
        { geo: rbox(2.0, 1.3, 0.08, 0.05), color: CREAM, at: MON, rot: MON_R },
        { geo: rbox(0.16, 0.5, 0.1, 0.03), color: RUST, at: [0.2, 0.3, -0.38] },
        { geo: rbox(0.9, 0.06, 0.5, 0.03), color: RUST, at: [0.2, 0.03, -0.35] },
        // books, a mortarboard on top, its tassel
        ...book(0.78, 0.14, 0.56, TEAL, 0.07, 0.1),
        ...book(0.72, 0.13, 0.52, RUST, 0.205, -0.08),
        ...book(0.74, 0.12, 0.5, "#E3BE62", 0.33, 0.18),
        { geo: cyl(0.2, 0.22, 0.14, 20), color: "#1A1216", at: [-1.25, 0.46, 0.3] },
        { geo: rbox(0.62, 0.04, 0.62, 0.01), color: "#1A1216", at: [-1.25, 0.55, 0.3], rot: [0, Math.PI / 4, 0] },
        { geo: tube([[-1.25, 0.58, 0.3], [-1.05, 0.58, 0.38], [-0.98, 0.42, 0.42], [-0.98, 0.3, 0.42]], 0.015), color: "#E3BE62", line: false },
        { geo: cyl(0.035, 0.02, 0.12, 10), color: "#E3BE62", at: [-0.98, 0.25, 0.42], line: false },
        // the report card on the desk, and a pencil
        { geo: rbox(0.62, 0.012, 0.82, 0.005), color: "#FFFAF4", at: [1.25, 0.006, 0.5], rot: [0, -0.2, 0] },
        { geo: cyl(0.03, 0.03, 0.7, 6).rotateZ(Math.PI / 2), color: "#E3BE62", at: [1.25, 0.035, 0.98], rot: [0, -0.5, 0], line: false },
        { geo: new THREE.ConeGeometry(0.03, 0.09, 6).rotateZ(-Math.PI / 2), color: "#E9C9A2", at: [1.57, 0.035, 1.15], rot: [0, -0.5, 0], line: false },
      ],
      screens: [
        { w: 1.86, h: 1.16, at: face(MON, MON_R, 0.045), rot: MON_R, src: shot("/work/simplein-school.jpg") },
        {
          w: 0.56,
          h: 0.76,
          at: [1.25, 0.014, 0.5],
          rot: [-Math.PI / 2, 0, -0.2],
          src: label(280, 380, (g, w, h) => {
            g.fillStyle = "#FFFAF4";
            g.fillRect(0, 0, w, h);
            g.fillStyle = RUST;
            g.fillRect(0, 0, w, 54);
            g.fillStyle = CREAM;
            g.font = `800 24px ${SANS}`;
            g.fillText("REPORT CARD", 20, 36);
            g.font = `600 20px ${SANS}`;
            ["Maths", "Science", "English", "History", "Art"].forEach((s, i) => {
              g.fillStyle = "#3F3A36";
              g.fillText(s, 20, 100 + i * 52);
              g.fillStyle = TEAL;
              g.fillText(["A+", "A", "A", "B+", "A+"][i], w - 60, 100 + i * 52);
              g.fillStyle = "rgba(26,18,22,.12)";
              g.fillRect(20, 114 + i * 52, w - 40, 2);
            });
          }),
        },
      ],
      foot: [3.0, 1.4],
      height: 1.6,
    };
  },

  // AI 3D Studio: the camera, the photos it took, and the faceted model they became, on a
  // turntable, with the scan's point cloud still settling round it.
  "ai-3d-studio": () => {
    const BODY = "#2A2228";
    const AMBER = "#FFB26B";
    const cloud: V3[] = Array.from({ length: 22 }, (_, i) => {
      const a = i * 2.39996;
      const y = 0.2 + ((i * 37) % 22) / 22;
      const r = 0.55 + ((i * 13) % 7) * 0.03;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
    return {
      parts: [
        // the camera, turned toward the turntable
        { geo: rbox(0.72, 0.46, 0.34, 0.07), color: BODY, at: [-1.15, 0.3, 0.2], rot: [0, 0.55, 0] },
        { geo: rbox(0.26, 0.14, 0.24, 0.04), color: BODY, at: [-1.2, 0.58, 0.18], rot: [0, 0.55, 0] },
        { geo: cyl(0.06, 0.06, 0.05, 14), color: AMBER, at: [-1.4, 0.56, 0.02], line: false },
        { geo: cyl(0.2, 0.2, 0.34, 28).rotateX(Math.PI / 2), color: "#3A3238", at: [-0.98, 0.3, 0.46], rot: [0, 0.55, 0] },
        { geo: cyl(0.15, 0.15, 0.02, 28).rotateX(Math.PI / 2), color: "glow:#5FB8A0", at: [-0.89, 0.3, 0.6], rot: [0, 0.55, 0], line: false },
        { geo: torus(0.2, 0.02), color: AMBER, at: [-0.95, 0.3, 0.52], rot: [0, 0.55, 0], line: false },
        // the photos it took, fanned on the desk
        { geo: rbox(0.6, 0.012, 0.42, 0.005), color: "#FFFAF4", at: [-1.05, 0.006, -0.45], rot: [0, 0.35, 0] },
        { geo: rbox(0.6, 0.012, 0.42, 0.005), color: "#FFFAF4", at: [-0.95, 0.02, -0.5], rot: [0, 0.1, 0] },
        // the turntable and the model
        { geo: cyl(0.62, 0.66, 0.1, 40), color: CREAM, at: [0.75, 0.05, 0] },
        { geo: torus(0.6, 0.02, Math.PI * 2, 48), color: AMBER, at: [0.75, 0.1, 0], rot: [Math.PI / 2, 0, 0], line: false },
        { geo: lathe([[0, 0], [0.26, 0], [0.32, 0.18], [0.22, 0.42], [0.16, 0.62], [0.22, 0.82], [0.3, 0.98], [0, 1.0]], 7), color: AMBER, at: [0.75, 0.1, 0] },
        { geo: many(() => sph(0.028, 8, 6), cloud), color: "glow:#7BE0C4", at: [0.75, 0.1, 0], line: false },
      ],
      screens: [{ w: 0.54, h: 0.36, at: [-0.95, 0.027, -0.5], rot: [-Math.PI / 2, 0, 0.1], src: shot("/work/ai-3d-studio.jpg") }],
      foot: [2.6, 1.4],
      height: 1.3,
    };
  },
};
