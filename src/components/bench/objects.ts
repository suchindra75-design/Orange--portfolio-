import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ProjectSlug } from "@/content/projects";
import recorded from "@/components/worlds/infinos-app/recorded.json";
import { CREAM, INK } from "./toon";

/**
 * THE EIGHT OBJECTS ON THE BENCH, built in code.
 *
 * Each is a small scene, a designer-toy version of the project: a hero object with real detail
 * and one or two supporting pieces that say what it does.
 *   RAYA                a laptop running RAYA, and its voice: a glowing orb in two rings
 *   ESP32               the board wired to a relay and a lit bulb, and the spoken line that did it
 *   EV Charging         two solar-topped stations, a wind turbine, a piezo speed breaker, a 3S pack
 *                       and BMS beside each, the sharing link between them and the ESP-NOW arc above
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

/**
 * What a part does while its object is performing (build.ts, `perform`). The object at rest (stills,
 * the lab, reduced motion) is drawn exactly as modelled. Each move shows what the real project does.
 *   spin    turns about its own axis                       (the wind turbine, a turntable, RAYA's rings)
 *   pulse   breathes in size                               (RAYA's voice, the bulb's light)
 *   blink   an LED: on, off, on
 *   ripple  comes and goes in turn, like a signal          (a sensor sending)
 *   travel  one bead moving along a path                   (current in a wire, a message on the air)
 */
export type Act =
  | { do: "spin"; axis: [number, number, number]; speed: number }
  | { do: "pulse"; amount: number; speed: number; phase?: number }
  | { do: "blink"; speed: number; phase?: number }
  | { do: "ripple"; speed: number; phase: number }
  | { do: "travel"; path: [number, number, number][]; speed: number; phase: number };
export type Part = { geo: THREE.BufferGeometry; color: string; at?: [number, number, number]; rot?: [number, number, number]; line?: boolean; act?: Act };
/** `play` redraws a drawn screen while its object performs (t in seconds): waves run, a recording replays. */
export type Screen = { w: number; h: number; at: [number, number, number]; rot?: [number, number, number]; src: string | (() => HTMLCanvasElement); play?: (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void };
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
const shot = (src: string) => `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=75`;

/** A small drawn label for a screen or a sign. */
function label(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  return () => {
    // Drawn at twice the size, so small type stays sharp when the camera comes close.
    const c = document.createElement("canvas");
    c.width = w * 2;
    c.height = h * 2;
    const g = c.getContext("2d")!;
    g.scale(2, 2);
    draw(g, w, h);
    return c;
  };
}
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";

/** INFINOS Telemetry's screen: its recorded readings (Field 1 and Field 2), plotted in its own colours. */
function plot(g: CanvasRenderingContext2D, w: number, h: number, pad: number, lw: number, title: string | null, upTo = 1) {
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
    rows.slice(0, Math.max(2, Math.ceil(rows.length * upTo))).forEach((r, i) => (i ? g.lineTo(x(r[0]), y(r[k])) : g.moveTo(x(r[0]), y(r[k]))));
    g.stroke();
  });
  if (title) {
    g.fillStyle = "#F2E9DD";
    g.font = `600 ${Math.round(pad * 0.9)}px ${MONO}`;
    g.fillText(title, pad, pad * 1.45);
  }
}

/** Brain Matrix's little screen: four drawn traces, running right to left as `t` (seconds) passes. */
function eeg(g: CanvasRenderingContext2D, w: number, h: number, time: number) {
  g.fillStyle = "#16100F";
  g.fillRect(0, 0, w, h);
  ["#F2E9DD", "#5FB8A0", "#C9566A", "#E3BE62"].forEach((col, k) => {
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.lineJoin = "round";
    g.beginPath();
    for (let x = 0; x <= w - 24; x += 4) {
      const at = x + time * 62;
      const t = at / 24;
      const spike = k === 2 && at % 330 > 220 && at % 330 < 250 ? -22 : 0;
      const y = 44 + k * 54 + Math.sin(t * (1.3 + k * 0.4) + k) * 9 + Math.sin(t * 4.1 + k * 2) * 5 + spike;
      if (x) g.lineTo(12 + x, y);
      else g.moveTo(12, y);
    }
    g.stroke();
  });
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
        { geo: sph(0.24, 40, 28), color: "glow:#FFC98E", at: [1.55, 0.62, 0.35], act: { do: "pulse", amount: 0.13, speed: 1.15 } },
        { geo: torus(0.4, 0.022), color: "#FFB26B", at: [1.55, 0.62, 0.35], rot: [1.25, 0.3, 0], line: false, act: { do: "spin", axis: [1, 0.35, 0], speed: 1.1 } },
        { geo: torus(0.36, 0.018), color: CREAM, at: [1.55, 0.62, 0.35], rot: [1.9, -0.5, 0.4], line: false, act: { do: "spin", axis: [0.3, 1, 0], speed: -1.5 } },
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
    const ESP_PATH: V3[] = [[-0.2, 0.2, 0.0], [0.0, 0.45, -0.1], [0.3, 0.33, -0.3], [0.5, 0.3, -0.36], [0.93, 0.2, -0.35], [1.15, 0.1, -0.3], [1.32, 0.09, -0.1], [1.45, 0.13, 0.05]];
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
        { geo: rbox(0.1, 0.03, 0.06, 0.01), color: "glow:#7BE0B8", at: [-0.42, 0.075, 0.42], line: false, act: { do: "blink", speed: 1.4 } },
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
          act: { do: "pulse", amount: 0.16, speed: 1.6 },
        },
        // the command on its way: board → relay → lamp
        ...[0, 0.5].map((phase): Part => ({ geo: sph(0.035, 12, 10), color: "glow:#7BE0B8", line: false, act: { do: "travel", path: ESP_PATH, speed: 0.55, phase } })),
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

  // EV Charging Stations: Station A (donor) and Station B (receiving), each with a solar panel on
  // top and a 3S pack with its BMS at its side; a wind turbine behind; a speed breaker with its
  // piezo discs and LED in front; the protected DC-DC link between them, energy flowing A → B;
  // the ESP-NOW link as a dotted arc; and a small car on Station B's cable.
  "ev-charging-stations": () => {
    const BODY = "#ECE6DC";
    const DARK = "#22282A";
    const CABLE = "#2A2420";
    const GOLD = "#F2C14E";
    const GREEN = "#5FB8A0";
    const PANEL = "#1D2430";
    const A = -1.05;
    const B = 1.05;
    const Z = -0.1;
    const TILT: V3 = [0.32, 0, 0];
    const station = (x: number, accent: string): Part[] => {
      const cells: V3[] = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) cells.push([-0.3 + c * 0.12, 0, -0.18 + r * 0.12]);
      return [
        { geo: rbox(0.52, 0.06, 0.42, 0.02), color: "#BDB6AA", at: [x, 0.03, Z] },
        { geo: rbox(0.4, 0.92, 0.28, 0.06), color: BODY, at: [x, 0.52, Z] },
        { geo: rbox(0.412, 0.07, 0.292, 0.02), color: accent, at: [x, 0.2, Z] },
        { geo: rbox(0.32, 0.28, 0.02, 0.02), color: DARK, at: [x, 0.7, Z + 0.145], line: false },
        // the holster and its plug, on the side facing the car
        { geo: rbox(0.06, 0.16, 0.12, 0.02), color: DARK, at: [x - 0.22, 0.5, Z], line: false },
        // the solar panel on its pole
        { geo: cyl(0.025, 0.025, 0.3, 10), color: "#9E9AA3", at: [x, 1.12, Z - 0.05], line: false },
        { geo: rbox(0.8, 0.03, 0.54, 0.015), color: "#CFCCD3", at: [x, 1.28, Z], rot: TILT },
        { geo: rbox(0.76, 0.02, 0.5, 0.01), color: PANEL, at: [x, 1.297, Z - 0.005], rot: TILT, line: false },
        { geo: many(() => rbox(0.105, 0.006, 0.105, 0.004, 1), cells), color: "#2C3A4E", at: [x, 1.309, Z - 0.01], rot: TILT, line: false },
      ];
    };
    const pack = (x: number): Part[] => [
      { geo: rbox(0.36, 0.03, 0.32, 0.012), color: DARK, at: [x, 0.015, 0.32] },
      // three 18650 cells in series, nickel strips at the ends, the BMS board standing behind them
      { geo: many(() => cyl(0.055, 0.055, 0.28, 20).rotateZ(Math.PI / 2), [[0, 0, -0.07], [0, 0, 0.045], [0, 0, 0.16]]), color: "#C0503A", at: [x, 0.085, 0.32] },
      { geo: many(() => cyl(0.03, 0.03, 0.012, 14).rotateZ(Math.PI / 2), [[0.146, 0, -0.07], [0.146, 0, 0.045], [0.146, 0, 0.16]]), color: "#CFCCD3", at: [x, 0.085, 0.32], line: false },
      { geo: many(() => rbox(0.012, 0.1, 0.3, 0.004, 1), [[-0.148, 0, 0.045], [0.155, 0, 0.045]]), color: "#CFCCD3", at: [x, 0.085, 0.32], line: false },
      { geo: rbox(0.3, 0.2, 0.018, 0.008), color: "#2F7F6C", at: [x, 0.13, 0.17] },
      { geo: rbox(0.09, 0.06, 0.02, 0.006), color: DARK, at: [x - 0.05, 0.14, 0.182], line: false },
      { geo: rbox(0.03, 0.03, 0.012, 0.004), color: "glow:#7BE0B8", at: [x + 0.08, 0.17, 0.182], line: false },
    ];
    // The ESP-NOW link: a dotted arc between the two stations.
    const arc: V3[] = range(13, 0, 1).map((i) => {
      const t = i / 12;
      return [-0.72 + t * 1.44, 1.06 + Math.sin(t * Math.PI) * 0.26, 0.2];
    });
    // The DC sharing link: from Station A's base to the converter and on to Station B's.
    const linkA: V3[] = [[A + 0.12, 0.03, Z - 0.2], [-0.55, 0.02, -0.46], [-0.21, 0.05, -0.52]];
    const linkB: V3[] = [[0.21, 0.05, -0.52], [0.55, 0.02, -0.46], [B - 0.12, 0.03, Z - 0.2]];
    const flow = (pts: V3[], n: number) => {
      const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
      return range(n, 0, 1).map((i): V3 => {
        const v = c.getPoint((i + 0.5) / n);
        return [v.x, v.y + 0.035, v.z];
      });
    };
    const blade = () => ellipsoid(0.035, 0.27, 0.012).translate(0, 0.27, 0);
    const HUB: V3 = [0, 1.36, -0.78];
    return {
      parts: [
        ...station(A, GREEN),
        ...station(B, GOLD),
        ...pack(A - 0.45),
        ...pack(B + 0.45),
        // the wind turbine behind
        { geo: cyl(0.022, 0.04, 1.36, 14), color: "#D8D4CC", at: [0, 0.68, -0.88] },
        { geo: rbox(0.12, 0.09, 0.2, 0.03), color: "#D8D4CC", at: [0, 1.36, -0.88] },
        { geo: sph(0.045, 14, 10), color: GOLD, at: HUB },
        { geo: mergeGeometries([0, 1, 2].map((k) => blade().rotateZ(0.3 + (k * Math.PI * 2) / 3)))!, color: "#F4EFE6", at: HUB, act: { do: "spin", axis: [0, 0, 1], speed: 2.6 } },
        // the converter on the sharing link, the cables, and the energy flowing A → B
        { geo: rbox(0.42, 0.18, 0.26, 0.04), color: "#2A2228", at: [0, 0.09, -0.52] },
        { geo: rbox(0.14, 0.022, 0.012, 0.004), color: "glow:#FFB26B", at: [0, 0.13, -0.386], line: false },
        { geo: tube(linkA, 0.018), color: CABLE, line: false },
        { geo: tube(linkB, 0.018), color: CABLE, line: false },
        ...[linkA, linkB].flatMap((pts, s) => [0, 1, 2].map((k): Part => ({ geo: sph(0.028, 14, 10), color: "glow:#FFB26B", line: false, act: { do: "travel", path: flow(pts, 8), speed: 0.42, phase: (k + 0.5) / 3 + s * 0.16 } }))),
        // ESP-NOW
        { geo: many(() => sph(0.018, 10, 8), arc), color: "glow:#9BF0D2", line: false },
        ...[0, 0.5].map((phase): Part => ({ geo: sph(0.036, 14, 10), color: "glow:#D6FFEF", line: false, act: { do: "travel", path: phase ? arc : [...arc].reverse(), speed: 0.4, phase } })),
        ...[0.1, 0.18].flatMap((r): Part[] => [A, B].map((x) => ({ geo: torus(r, 0.012, Math.PI / 2, 16), color: "glow:#9BF0D2", at: [x + (x < 0 ? 0.22 : -0.22), 0.98, 0.2] as V3, rot: [0, 0, x < 0 ? -Math.PI / 4 : (Math.PI * 3) / 4] as V3, line: false }))),
        // the speed breaker, its piezo discs and the LED that lights when they generate
        { geo: many(() => cyl(0.075, 0.075, 0.13, 20).rotateZ(Math.PI / 2), range(4, -0.7, 0.26).map((x): V3 => [x, 0, 0])), color: GOLD, at: [0, 0, 0.72] },
        { geo: many(() => cyl(0.0755, 0.0755, 0.13, 20).rotateZ(Math.PI / 2), range(4, -0.57, 0.26).map((x): V3 => [x, 0, 0])), color: "#1E1A18", at: [0, 0, 0.72] },
        { geo: many(() => cyl(0.045, 0.045, 0.012, 18), range(4, -0.6, 0.22).map((x): V3 => [x, 0.006, 0])), color: "#E3BE62", at: [0, 0, 0.87], line: false },
        { geo: tube([[-0.62, 0.012, 0.87], [-0.8, 0.012, 0.85], [-0.92, 0.02, 0.8]], 0.008), color: CABLE, line: false },
        { geo: sph(0.035, 12, 10), color: "glow:#FF5A3C", at: [-0.94, 0.035, 0.79], line: false, act: { do: "blink", speed: 0.9 } },
        // the car on Station B's cable
        { geo: rbox(0.82, 0.17, 0.4, 0.07), color: "#EFE8DE", at: [0.15, 0.15, 0.3] },
        { geo: rbox(0.46, 0.15, 0.36, 0.07), color: "#2B3236", at: [0.11, 0.29, 0.3] },
        { geo: rbox(0.42, 0.035, 0.37, 0.014), color: "#EFE8DE", at: [0.11, 0.38, 0.3] },
        { geo: many(() => cyl(0.08, 0.08, 0.06, 20).rotateX(Math.PI / 2), [[-0.13, 0, -0.18], [-0.13, 0, 0.18], [0.43, 0, -0.18], [0.43, 0, 0.18]]), color: "#1E1A18", at: [0, 0.08, 0.3], line: false },
        { geo: rbox(0.03, 0.04, 0.06, 0.01), color: "glow:#7BE0B8", at: [0.56, 0.2, 0.2], line: false, act: { do: "blink", speed: 1.3, phase: 0.5 } },
        { geo: tube([[B - 0.25, 0.48, Z + 0.02], [B - 0.32, 0.2, 0.05], [0.75, 0.12, 0.14], [0.58, 0.2, 0.2]], 0.02), color: CABLE, line: false },
      ],
      screens: [A, B].map((x): Screen => {
        const donor = x < 0;
        return {
          w: 0.28,
          h: 0.24,
          at: [x, 0.7, Z + 0.157],
          src: label(280, 240, (g, w, h) => {
            g.fillStyle = "#101511";
            g.fillRect(0, 0, w, h);
            g.fillStyle = "#A39C8E";
            g.font = `600 22px ${MONO}`;
            g.fillText(donor ? "STATION A" : "STATION B", 18, 38);
            g.fillStyle = donor ? "#7BE0C4" : "#F2C14E";
            g.font = `800 76px ${SANS}`;
            g.fillText(donor ? "85%" : "20%", 16, 122);
            g.fillStyle = "rgba(242,233,221,.15)";
            g.fillRect(18, 144, w - 36, 18);
            g.fillStyle = donor ? "#7BE0C4" : "#F2C14E";
            g.fillRect(18, 144, (w - 36) * (donor ? 0.85 : 0.2), 18);
            g.fillStyle = "#F2E9DD";
            g.font = `700 22px ${MONO}`;
            g.fillText(donor ? "DONOR → B" : "RECEIVE ← A", 18, 206);
          }),
        };
      }),
      foot: [3.4, 1.7],
      height: 1.6,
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
        // the display's own light
        { geo: sph(0.022, 12, 10), color: "glow:#7BE0C4", at: [0.36, 0.56, 0.61], line: false, act: { do: "blink", speed: 0.8 } },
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
        ...[0.16, 0.27, 0.38].map((r): Part => ({ geo: torus(r, 0.016, Math.PI / 2, 20), color: "glow:#9BF0D2", at: [-1.05, 0.5, 0.36], rot: [0, 0, Math.PI / 4], line: false, act: { do: "ripple", speed: 0.9, phase: -(r - 0.16) * 1.3 } })),
      ],
      screens: [
        { w: 1.76, h: 1.06, at: face(MON, MON_R, 0.045), rot: MON_R, src: label(640, 384, (g, w, h) => plot(g, w, h, 30, 6, "RECORDED DATA · REPLAYED")), play: (g, w, h, t) => plot(g, w, h, 30, 6, "RECORDED DATA · REPLAYED", Math.min(1, (t % 9) / 7)) },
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
        ...[-0.12, 0, 0.12].map((x, k): Part => ({ geo: rbox(0.05, 0.03, 0.03, 0.01, 1), color: "glow:#9BF0D2", at: [1.18 + x, 0.16, -0.095], line: false, act: { do: "blink", speed: 1.6, phase: k / 3 } })),
        ...[0, 0.5].map((phase): Part => ({ geo: sph(0.032, 12, 10), color: "glow:#9BF0D2", line: false, act: { do: "travel", path: [[0.42, HY + 1.0, -0.2], [0.62, HY + 0.62, -0.42], [0.85, 0.32, -0.45], [1.05, 0.16, -0.3]], speed: 0.6, phase } })),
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
          src: label(420, 252, (g, w, h) => eeg(g, w, h, 0)),
          play: eeg,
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
        { geo: cyl(0.035, 0.02, 0.12, 10), color: "#E3BE62", at: [-0.98, 0.25, 0.42], line: false, act: { do: "pulse", amount: 0.12, speed: 0.8 } },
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
        { geo: cyl(0.15, 0.15, 0.02, 28).rotateX(Math.PI / 2), color: "glow:#5FB8A0", at: [-0.89, 0.3, 0.6], rot: [0, 0.55, 0], line: false, act: { do: "pulse", amount: 0.18, speed: 0.7 } },
        { geo: torus(0.2, 0.02), color: AMBER, at: [-0.95, 0.3, 0.52], rot: [0, 0.55, 0], line: false },
        // the photos it took, fanned on the desk
        { geo: rbox(0.6, 0.012, 0.42, 0.005), color: "#FFFAF4", at: [-1.05, 0.006, -0.45], rot: [0, 0.35, 0] },
        { geo: rbox(0.6, 0.012, 0.42, 0.005), color: "#FFFAF4", at: [-0.95, 0.02, -0.5], rot: [0, 0.1, 0] },
        // the turntable and the model
        { geo: cyl(0.62, 0.66, 0.1, 40), color: CREAM, at: [0.75, 0.05, 0] },
        { geo: torus(0.6, 0.02, Math.PI * 2, 48), color: AMBER, at: [0.75, 0.1, 0], rot: [Math.PI / 2, 0, 0], line: false },
        { geo: lathe([[0, 0], [0.26, 0], [0.32, 0.18], [0.22, 0.42], [0.16, 0.62], [0.22, 0.82], [0.3, 0.98], [0, 1.0]], 7), color: AMBER, at: [0.75, 0.1, 0], act: { do: "spin", axis: [0, 1, 0], speed: 0.9 } },
        { geo: many(() => sph(0.028, 8, 6), cloud), color: "glow:#7BE0C4", at: [0.75, 0.1, 0], line: false, act: { do: "spin", axis: [0, 1, 0], speed: -0.45 } },
      ],
      screens: [{ w: 0.54, h: 0.36, at: [-0.95, 0.027, -0.5], rot: [-Math.PI / 2, 0, 0.1], src: shot("/work/ai-3d-studio.jpg") }],
      foot: [2.6, 1.4],
      height: 1.3,
    };
  },
};
