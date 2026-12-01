/*
 * THE STATUE: the footer's main character. A generic figure (not anyone's likeness) cast as a
 * monument to making things: standing head to toe on a black plinth, one hand on the hip, the
 * other holding a pencil up like a torch. It is drawn in the crowd's own ink-on-paper style,
 * heavier: thick contours and hatched shade on the side away from the light (upper left).
 *
 * Everything is plain data (shapes with absolute coordinates, feet at 0,0), so the footer can
 * draw it three times with a little hand-drawn wobble each and flick between them: the "line
 * boil" of hand-drawn animation. The wobble moves every coordinate by the same amount wherever
 * it appears, so joints never crack.
 */

export const INK = "#140F0B";
export const PAPER = "#FFF3E8";
export const HATCH = "hatch"; // a fill / stroke that means "the hatch pattern"

export type Shape =
  | { k: "path"; d: string; fill?: string; stroke?: string; sw?: number; o?: number; butt?: boolean }
  | { k: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill?: string; stroke?: string; sw?: number };

const SW = 3.4; // contour
const sw = 2.2; // detail

/** A limb: an ink tube with a paper core, along a polyline. */
function tube(pts: [number, number][], w: number, hatch = 0, butt = false): Shape[] {
  const d = "M" + pts.map(([x, y]) => `${x} ${y}`).join(" L");
  const out: Shape[] = [
    { k: "path", d, stroke: INK, sw: w + SW * 2, butt },
    { k: "path", d, stroke: PAPER, sw: w, butt },
  ];
  // A cut end (a rolled sleeve) gets its ink edge drawn across.
  if (butt) {
    const [[x0, y0], [x1, y1]] = pts.slice(-2);
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nx = (-(y1 - y0) / l) * (w / 2 + SW);
    const ny = ((x1 - x0) / l) * (w / 2 + SW);
    out.push({ k: "path", d: `M${(x1 + nx).toFixed(1)} ${(y1 + ny).toFixed(1)} L${(x1 - nx).toFixed(1)} ${(y1 - ny).toFixed(1)}`, stroke: INK, sw: SW });
  }
  // Shade the far side: the same line, nudged right and down, drawn in hatch.
  if (hatch) out.push({ k: "path", d: "M" + pts.map(([x, y]) => `${x + hatch} ${y + hatch * 0.4}`).join(" L"), stroke: HATCH, sw: w * 0.42 });
  return out;
}

const P = (d: string, more: Omit<Extract<Shape, { k: "path" }>, "k" | "d"> = {}): Shape => ({ k: "path", d, ...more });
const line = (d: string, w = sw, stroke = INK): Shape => P(d, { stroke, sw: w });

export const STATUE: Shape[] = [
  // ── Legs: the weight on the left one, the right relaxed and turned out
  ...tube([[-24, -175], [-26, -95], [-28, -24]], 40, 9),
  ...tube([[22, -175], [33, -98], [42, -24]], 38, 9),
  line("M-25 -150 L-27 -40", 1.6),
  line("M26 -150 L38 -40", 1.6),
  line("M-46 -36 L-8 -38", 2),
  line("M22 -38 L60 -34", 2),
  // shoes
  P("M-52 0 C-56 -12 -48 -26 -32 -26 L-16 -26 C-8 -24 -6 -12 -6 0 Z", { fill: INK, stroke: INK, sw: SW }),
  P("M22 0 C22 -14 28 -26 42 -26 L52 -24 C62 -20 68 -8 68 0 Z", { fill: INK, stroke: INK, sw: SW }),
  line("M-49 -6 L-9 -6", 2.4, PAPER),
  line("M25 -6 L64 -6", 2.4, PAPER),
  // trousers' seat, over the tops of the legs
  P("M-47 -198 L47 -198 C48 -182 47 -166 43 -150 L2 -144 L-2 -144 L-45 -150 C-49 -166 -49 -182 -47 -198 Z", { fill: PAPER }),
  line("M-47 -198 C-49 -182 -49 -166 -45 -150", SW),
  line("M47 -198 C48 -182 47 -166 43 -150", SW),
  line("M0 -188 L0 -146", sw),
  line("M-40 -188 C-32 -180 -29 -172 -28 -160", 1.8),
  line("M40 -188 C32 -180 29 -172 28 -160", 1.8),
  P("M30 -190 C40 -184 44 -170 43 -152 L30 -150 C32 -164 32 -178 30 -190 Z", { fill: HATCH }),

  // ── Arms, tucked under the shirt's shoulders: one on the hip, one raised
  ...tube([[48, -330], [96, -270], [58, -218]], 22, 5),
  ...tube([[44, -334], [82, -292]], 34, 0, true),
  ...tube([[-48, -334], [-80, -402], [-74, -474]], 22, 5),
  ...tube([[-46, -330], [-70, -376]], 34, 0, true),

  // ── Shirt
  P("M-16 -350 L-52 -340 C-64 -334 -66 -312 -62 -290 C-56 -262 -50 -228 -48 -196 L48 -196 C50 -228 56 -262 62 -290 C66 -312 64 -334 52 -340 L16 -350 Z", {
    fill: PAPER,
    stroke: INK,
    sw: SW,
  }),
  P("M30 -336 C50 -330 58 -302 55 -272 C51 -242 47 -216 45 -200 L30 -200 C34 -228 40 -264 38 -298 C37 -318 35 -330 30 -336 Z", { fill: HATCH }),
  line("M2 -328 L2 -200", 1.6),
  ...[-306, -280, -254, -228].map((y): Shape => ({ k: "ellipse", cx: 6, cy: y, rx: 2.4, ry: 2.4, fill: INK })),
  line("M-42 -302 L-20 -302 L-21 -280 L-41 -280 Z", 1.9),
  line("M-42 -262 C-34 -252 -28 -244 -24 -232", 1.6),
  line("M34 -306 C26 -296 22 -288 20 -276", 1.6),
  // collar
  P("M-16 -350 L-28 -336 L-6 -320 L0 -332 Z", { fill: PAPER, stroke: INK, sw }),
  P("M16 -350 L28 -336 L6 -320 L0 -332 Z", { fill: PAPER, stroke: INK, sw }),
  // belt and buckle
  P("M-49 -204 L49 -204 L48 -190 L-48 -190 Z", { fill: INK, stroke: INK, sw }),
  P("M-9 -206 L9 -206 L9 -188 L-9 -188 Z", { fill: PAPER, stroke: INK, sw }),

  // ── Neck and head
  P("M-11 -374 L11 -374 L11 -344 L-11 -344 Z", { fill: PAPER, stroke: INK, sw }),
  P("M-11 -370 L11 -370 L11 -354 C4 -350 -4 -350 -11 -356 Z", { fill: HATCH }),
  { k: "ellipse", cx: -26, cy: -392, rx: 5.5, ry: 9, fill: PAPER, stroke: INK, sw },
  { k: "ellipse", cx: 26, cy: -392, rx: 5.5, ry: 9, fill: PAPER, stroke: INK, sw },
  { k: "ellipse", cx: 0, cy: -394, rx: 26, ry: 31, fill: PAPER, stroke: INK, sw: SW },
  P("M14 -416 C27 -406 29 -384 18 -366 C23 -384 23 -402 14 -416 Z", { fill: HATCH }),
  // hair: a big wavy quiff
  P("M-29 -394 C-35 -420 -22 -440 -4 -442 C4 -454 28 -450 31 -432 C39 -422 35 -404 28 -392 C24 -404 21 -411 15 -417 C7 -409 -6 -413 -14 -421 C-18 -410 -24 -401 -29 -394 Z", {
    fill: INK,
    stroke: INK,
    sw,
  }),
  line("M-14 -432 C-6 -440 6 -442 14 -437", 2, PAPER),
  // face: looking up at the pencil, set and sure
  { k: "ellipse", cx: -12, cy: -400, rx: 3, ry: 3.4, fill: INK },
  { k: "ellipse", cx: 8, cy: -400, rx: 3, ry: 3.4, fill: INK },
  line("M-20 -410 L-6 -408", 2.6),
  line("M4 -408 L18 -411", 2.6),
  P("M-1 -396 L-5 -382 L1 -381", { stroke: INK, sw: 1.9 }),
  P("M-11 -373 C-5 -366 4 -366 9 -374", { stroke: INK, sw: 2.4 }),

  // the hand on the hip, in front of the shirt
  { k: "ellipse", cx: 56, cy: -216, rx: 12, ry: 10, fill: PAPER, stroke: INK, sw },
  line("M50 -222 L48 -208 M56 -224 L54 -208", 1.4),

  // ── The pencil, held up like a torch
  P("M-82 -588 L-68 -588 L-68 -490 L-82 -490 Z", { fill: PAPER, stroke: INK, sw: SW }),
  line("M-77.3 -586 L-77.3 -492 M-72.7 -586 L-72.7 -492", 1.4),
  P("M-82 -588 L-75 -616 L-68 -588 Z", { fill: PAPER, stroke: INK, sw }),
  P("M-77.6 -605 L-75 -616 L-72.4 -605 Z", { fill: INK }),
  P("M-71 -586 L-68 -586 L-68 -492 L-71 -492 Z", { fill: HATCH }),
  // the fist round it
  P("M-90 -478 C-92 -492 -88 -505 -78 -505 L-66 -504 C-59 -501 -58 -487 -61 -478 Z", { fill: PAPER, stroke: INK, sw }),
  line("M-89 -492 L-62 -492 M-90 -484 L-61 -484", 1.6),
  P("M-66 -504 C-58 -507 -55 -497 -61 -493", { stroke: INK, sw: 1.8 }),
];

/** The marks round the pencil's point: it is the one thing in the scene that shines. */
export const SPARKS: Shape[] = [
  ...[-160, -132, -104, -76, -48, -20].map((deg): Shape => {
    const a = (deg * Math.PI) / 180;
    const cx = -75;
    const cy = -620;
    const r0 = deg === -104 || deg === -76 ? 20 : 17;
    const r1 = r0 + (deg % 56 === 0 ? 16 : 22);
    return line(`M${(cx + Math.cos(a) * r0).toFixed(1)} ${(cy + Math.sin(a) * r0).toFixed(1)} L${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)}`, 3.4);
  }),
];

/** The plinth, its top at 0: an ink block with a lit edge and an engraved border. */
export const PLINTH: Shape[] = [
  P("M-152 0 L152 0 L152 26 L-152 26 Z", { fill: INK, stroke: INK, sw: 2 }),
  P("M-130 26 L130 26 L130 340 L-130 340 Z", { fill: INK, stroke: INK, sw: 2 }),
  P("M-148 5 L70 5", { stroke: PAPER, sw: 2.2, o: 0.55 }),
  P("M-112 48 L112 48 L112 330 L-112 330 Z", { stroke: PAPER, sw: 1.6, o: 0.4 }),
  P("M-126 30 L-126 336", { stroke: PAPER, sw: 2, o: 0.3 }),
];

/**
 * The shade behind him: a brush-drawn ink disc, centred on his chest (coordinates from his feet).
 * It sits behind the name, so the name's middle letters read cream on black.
 */
export const SHADE: Shape[] = [
  {
    k: "path",
    d:
      Array.from({ length: 140 }, (_, i) => {
        const a = (i / 140) * Math.PI * 2;
        const r = 268 * (1 + 0.012 * Math.sin(a * 5 + 1) + 0.008 * Math.sin(a * 11));
        return `${i ? "L" : "M"}${(Math.cos(a) * r).toFixed(1)} ${(-300 + Math.sin(a) * r).toFixed(1)}`;
      }).join(" ") + " Z",
    fill: INK,
  },
];

/** A thick ink edge round the whole figure, drawn under it, so it cuts out of the crowd behind. */
export function edge(shapes: Shape[], w = 12): Shape[] {
  return shapes
    .filter((s) => s.fill !== HATCH && s.stroke !== HATCH)
    .map((s) => (s.k === "path" ? { ...s, fill: s.fill ? INK : undefined, stroke: INK, sw: (s.sw ?? 0) + w, o: undefined } : { ...s, fill: INK, stroke: INK, sw: (s.sw ?? 0) + w }));
}

/* ───────────────────── the wobble ───────────────────── */

function hash(n: number, v: number) {
  let h = Math.imul(Math.round(n * 10) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(v + 1, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

/** The same shapes, redrawn by a slightly different hand (variant 0 is the clean drawing). */
export function wobble(shapes: Shape[], v: number, amp = 1.3): Shape[] {
  if (v === 0) return shapes;
  const j = (n: number) => +(n + hash(n, v) * amp).toFixed(2);
  return shapes.map((s) =>
    s.k === "path" ? { ...s, d: s.d.replace(/-?\d+(\.\d+)?/g, (m) => String(j(parseFloat(m)))) } : { ...s, cx: j(s.cx), cy: j(s.cy), rx: s.rx + hash(s.rx, v) * 0.6, ry: s.ry + hash(s.ry, v + 7) * 0.6 },
  );
}
