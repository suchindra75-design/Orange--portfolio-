/**
 * A SMALL BOX PHYSICS (the footer's drop). Rotating rectangles under gravity: a separating-axis
 * test finds where two boxes touch, and impulses with friction hold a pile up. About twenty bodies,
 * stepped only while something is falling or being thrown. Pixels and seconds, y down.
 */
export type Body = { x: number; y: number; a: number; vx: number; vy: number; w: number; hw: number; hh: number; im: number; ii: number };
export type Grab = { body: Body; lx: number; ly: number; x: number; y: number };
type P = [number, number];
type Contact = { A: Body; B: Body; nx: number; ny: number; pen: number; ax: number; ay: number; bx: number; by: number; mn: number; mt: number; bias: number; jn: number; jt: number };

export function box(x: number, y: number, hw: number, hh: number, fixed = false): Body {
  const m = (hw * hh * 4) / 9000;
  return { x, y, a: 0, vx: 0, vy: 0, w: 0, hw, hh, im: fixed ? 0 : 1 / m, ii: fixed ? 0 : 3 / (m * (hw * hw + hh * hh)) };
}

/** Is a point inside a body? Returns it in the body's own axes, or null. */
export function hit(b: Body, x: number, y: number): P | null {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const lx = (x - b.x) * c + (y - b.y) * s;
  const ly = -(x - b.x) * s + (y - b.y) * c;
  return Math.abs(lx) <= b.hw + 6 && Math.abs(ly) <= b.hh + 6 ? [lx, ly] : null;
}

function corners(b: Body): P[] {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const ux = c * b.hw;
  const uy = s * b.hw;
  const vx = -s * b.hh;
  const vy = c * b.hh;
  return [
    [b.x - ux - vx, b.y - uy - vy],
    [b.x + ux - vx, b.y + uy - vy],
    [b.x + ux + vx, b.y + uy + vy],
    [b.x - ux + vx, b.y - uy + vy],
  ];
}

type Face = { s: number; nx: number; ny: number; p: P; q: P };
/** The face of `of` that `other` is least sunk behind, or null when it is clear of one. */
function shallowest(of: P[], other: P[]): Face | null {
  let best: Face | null = null;
  for (let i = 0; i < 4; i++) {
    const p = of[i];
    const q = of[(i + 1) % 4];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const nx = (q[1] - p[1]) / l;
    const ny = -(q[0] - p[0]) / l;
    let m = Infinity;
    for (const v of other) m = Math.min(m, (v[0] - p[0]) * nx + (v[1] - p[1]) * ny);
    if (m > 0) return null;
    if (!best || m > best.s) best = { s: m, nx, ny, p, q };
  }
  return best;
}
/** Keep the part of a segment in front of a line. */
function clip(seg: P[], o: P, dx: number, dy: number): P[] {
  const d = seg.map((v) => (v[0] - o[0]) * dx + (v[1] - o[1]) * dy);
  const out = seg.filter((_, i) => d[i] >= 0);
  if (d[0] * d[1] < 0) {
    const t = d[0] / (d[0] - d[1]);
    out.push([seg[0][0] + (seg[1][0] - seg[0][0]) * t, seg[0][1] + (seg[1][1] - seg[0][1]) * t]);
  }
  return out;
}

function touch(A: Body, B: Body, dt: number, out: Contact[]) {
  if (!A.im && !B.im) return;
  if (A.im && B.im) {
    const r = Math.hypot(A.hw, A.hh) + Math.hypot(B.hw, B.hh);
    if ((A.x - B.x) ** 2 + (A.y - B.y) ** 2 > r * r) return;
  }
  const va = corners(A);
  const vb = corners(B);
  const fa = shallowest(va, vb);
  if (!fa) return;
  const fb = shallowest(vb, va);
  if (!fb) return;
  const flip = fb.s > fa.s + 0.4; // the small bias keeps a resting box from swapping faces
  const f = flip ? fb : fa;
  const inc = flip ? va : vb;
  let k = 0;
  let low = Infinity;
  for (let i = 0; i < 4; i++) {
    const p = inc[i];
    const q = inc[(i + 1) % 4];
    const d = ((q[1] - p[1]) * f.nx - (q[0] - p[0]) * f.ny) / Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < low) {
      low = d;
      k = i;
    }
  }
  const l = Math.hypot(f.q[0] - f.p[0], f.q[1] - f.p[1]);
  const ux = (f.q[0] - f.p[0]) / l;
  const uy = (f.q[1] - f.p[1]) / l;
  let seg = clip([inc[k], inc[(k + 1) % 4]], f.p, ux, uy);
  if (seg.length < 2) return;
  seg = clip(seg, f.q, -ux, -uy);
  const g = flip ? -1 : 1;
  const nx = f.nx * g;
  const ny = f.ny * g;
  for (const [x, y] of seg) {
    const pen = -((x - f.p[0]) * f.nx + (y - f.p[1]) * f.ny);
    if (pen <= 0) continue;
    const ax = x - A.x;
    const ay = y - A.y;
    const bx = x - B.x;
    const by = y - B.y;
    const an = ax * ny - ay * nx;
    const bn = bx * ny - by * nx;
    const at = ax * nx + ay * ny;
    const bt = bx * nx + by * ny;
    const vn = (B.vx - B.w * by - A.vx + A.w * ay) * nx + (B.vy + B.w * bx - A.vy - A.w * ax) * ny;
    out.push({
      A, B, nx, ny, pen, ax, ay, bx, by,
      mn: 1 / (A.im + B.im + an * an * A.ii + bn * bn * B.ii),
      mt: 1 / (A.im + B.im + at * at * A.ii + bt * bt * B.ii),
      bias: (0.18 / dt) * Math.max(0, pen - 0.6) + (vn < -220 ? -vn * 0.22 : 0),
      jn: 0,
      jt: 0,
    });
  }
}

const push = (k: Contact, x: number, y: number) => {
  const { A, B } = k;
  A.vx -= x * A.im;
  A.vy -= y * A.im;
  A.w -= (k.ax * y - k.ay * x) * A.ii;
  B.vx += x * B.im;
  B.vy += y * B.im;
  B.w += (k.bx * y - k.by * x) * B.ii;
};

/** One step. Returns the fastest body's speed, so the caller can tell when the pile has settled. */
export function step(bodies: Body[], walls: Body[], grab: Grab | null, dt: number) {
  for (const b of bodies) {
    b.vy += 2300 * dt;
    b.vx *= 0.999;
    b.w *= 0.995;
  }
  if (grab) {
    // A spring from the finger to the spot it took hold of.
    const b = grab.body;
    const c = Math.cos(b.a);
    const s = Math.sin(b.a);
    const rx = grab.lx * c - grab.ly * s;
    const ry = grab.lx * s + grab.ly * c;
    b.vx += ((grab.x - b.x - rx) * 256 - b.vx * 35) * dt;
    b.vy += ((grab.y - b.y - ry) * 256 - b.vy * 35 - 2300) * dt;
    b.w *= 0.94;
  }
  const cs: Contact[] = [];
  for (let i = 0; i < bodies.length; i++) {
    for (const w of walls) touch(w, bodies[i], dt, cs);
    for (let j = i + 1; j < bodies.length; j++) touch(bodies[i], bodies[j], dt, cs);
  }
  for (let it = 0; it < 10; it++)
    for (const k of cs) {
      const { A, B, nx, ny } = k;
      let r = B.vx - B.w * k.by - A.vx + A.w * k.ay;
      let s = B.vy + B.w * k.bx - A.vy - A.w * k.ax;
      const n0 = k.jn;
      k.jn = Math.max(0, n0 + (k.bias - r * nx - s * ny) * k.mn);
      push(k, (k.jn - n0) * nx, (k.jn - n0) * ny);
      r = B.vx - B.w * k.by - A.vx + A.w * k.ay;
      s = B.vy + B.w * k.bx - A.vy - A.w * k.ax;
      const t0 = k.jt;
      const max = 0.5 * k.jn;
      k.jt = Math.max(-max, Math.min(max, t0 - (s * nx - r * ny) * k.mt));
      push(k, -(k.jt - t0) * ny, (k.jt - t0) * nx);
    }
  let top = 0;
  for (const b of bodies) {
    const v = Math.hypot(b.vx, b.vy);
    if (v > 2600) {
      b.vx *= 2600 / v;
      b.vy *= 2600 / v;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.w * dt;
    top = Math.max(top, v);
  }
  return top;
}
