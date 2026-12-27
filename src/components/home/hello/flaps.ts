import { breathe } from "@/lib/idle";

/**
 * THE FLAPS (Board.tsx): a split-flap display drawn on one canvas. Each letter is painted once and
 * then only copied, and only tiles that are turning are redrawn. (A version with one element per
 * flap looked the same but gave the browser hundreds of layers and made scrolling stutter.)
 */
export type Group = { text: string; size: number; tone: "name" | "plain" | "when" };
export type Row = { groups: Group[]; hot?: boolean };
type Tile = { x: number; y: number; w: number; h: number; tone: string; at: string; to: string; from: string; next: string; start: number; left: number };

const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-'&";
const FLIP = 85; // ms for one flap; the last one lands slower
const TONES: Record<string, [string, string]> = { name: ["#100b08", "#FFF3E8"], plain: ["#100b08", "#FFF3E8"], when: ["#100b08", "#FFB26B"], hot: ["#EE5418", "#140F0B"] };

export function createFlaps(canvas: HTMLCanvasElement, still: boolean, dpr: (w: number, h: number) => number) {
  const g = canvas.getContext("2d")!;
  const faces = new Map<string, HTMLCanvasElement>();
  let tiles: Tile[] = [];
  let rows: Row[] = [];
  let width = 0;
  let ratio = 1;
  let raf = 0;
  let font = "sans-serif";
  let lit = false;
  let loaded = false;

  /** A whole tile with its letter, painted once per letter, colour and size. */
  const face = (t: Tile, ch: string) => {
    const key = `${ch}|${t.tone}|${t.w}`;
    let c = faces.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = Math.round(t.w * ratio);
    c.height = Math.round(t.h * ratio);
    const p = c.getContext("2d")!;
    p.scale(ratio, ratio);
    const [ground, ink] = TONES[t.tone];
    p.fillStyle = ground;
    p.beginPath();
    p.roundRect(0, 0, t.w, t.h, t.w * 0.14);
    p.fill();
    p.fillStyle = ink;
    p.font = `700 ${t.w}px ${font}`;
    p.textAlign = "center";
    p.textBaseline = "alphabetic";
    p.fillText(ch, t.w / 2, t.h / 2 + t.w * 0.35, t.w * 0.92);
    faces.set(key, c);
    return c;
  };
  /** Half a tile, squeezed towards the hinge by `k` (1 = flat open), darkened as it turns away. */
  const half = (t: Tile, ch: string, top: boolean, k: number, shade: number) => {
    const c = face(t, ch);
    const H = c.height / 2;
    const h = (t.h / 2) * k;
    const y = top ? t.y + t.h / 2 - h : t.y + t.h / 2;
    g.drawImage(c, 0, top ? 0 : H, c.width, H, t.x, y, t.w, h);
    if (shade > 0) {
      g.fillStyle = `rgba(0,0,0,${shade})`;
      g.fillRect(t.x, y, t.w, h);
    }
  };
  const paint = (t: Tile, now: number) => {
    g.clearRect(t.x - 0.5, t.y - 0.5, t.w + 1, t.h + 1);
    if (!t.left) {
      half(t, t.at, true, 1, 0);
      half(t, t.at, false, 1, 0);
    } else {
      const k = Math.min(1, Math.max(0, (now - t.start) / (t.left === 1 ? FLIP * 1.9 : FLIP)));
      half(t, t.next, true, 1, 0.3 * (1 - k));
      half(t, t.from, false, 1, 0.25 * k);
      if (k < 0.45) half(t, t.from, true, Math.cos((k / 0.45) * (Math.PI / 2)), 0.4 * (k / 0.45));
      else half(t, t.next, false, Math.sin(((k - 0.45) / 0.55) * (Math.PI / 2)), 0.4 * (1 - (k - 0.45) / 0.55));
    }
    g.fillStyle = "rgba(0,0,0,.5)";
    g.fillRect(t.x, t.y + t.h / 2 - 0.5, t.w, 1);
  };
  /** Paint the letters the first rattle will need, a few at a time, before the board is reached. */
  const ahead = async () => {
    const id = ++batch;
    const kinds = new Map(tiles.map((t) => [`${t.tone}|${t.w}`, t]));
    for (const t of kinds.values())
      for (let i = 0; i < DRUM.length; i += 6) {
        await breathe();
        if (id !== batch) return;
        for (const ch of DRUM.slice(i, i + 6)) face(t, ch);
      }
  };
  let batch = 0;
  let odd = false;
  const frame = (now: number) => {
    // Thirty flips a second look the same as sixty on a flap this small, for half the work.
    odd = !odd;
    if (odd) {
      raf = requestAnimationFrame(frame);
      return;
    }
    let busy = false;
    for (const t of tiles) {
      if (!t.left) continue;
      busy = true;
      if (now < t.start) continue;
      if (now >= t.start + (t.left === 1 ? FLIP * 1.9 : FLIP)) {
        t.at = t.from = t.next;
        t.left--;
        if (t.left) {
          t.next = t.left === 1 ? t.to : DRUM[(DRUM.indexOf(t.to) - t.left + 1 + DRUM.length * 2) % DRUM.length];
          t.start = now;
        }
      }
      paint(t, now);
    }
    raf = busy ? requestAnimationFrame(frame) : 0;
  };

  /** Where every tile sits: three groups across when wide, stacked in threes on a phone. */
  const lay = () => {
    const old = tiles;
    const wide = width >= 640;
    const gap = 0.09;
    tiles = [];
    let y = 0;
    for (const r of rows) {
      let row = 0;
      r.groups.forEach((q, i) => {
        const span = (n: number) => n + (n - 1) * gap;
        const w = wide ? (width * 0.915) / r.groups.reduce((s, x) => s + span(x.size), 0) : width / span(q.tone === "name" ? 12 : 18);
        const h = w * 1.4;
        const before = r.groups.slice(0, i).reduce((s, x) => s + span(x.size) * w, 0);
        const x0 = wide ? before + (i * width * 0.085) / (r.groups.length - 1) : 0;
        for (let k = 0; k < q.size; k++) tiles.push({ x: x0 + k * w * (1 + gap), y, w, h, tone: r.hot ? "hot" : q.tone, at: " ", to: " ", from: " ", next: " ", start: 0, left: 0 });
        row = h;
        if (!wide) y += h + (i < r.groups.length - 1 ? 5 : 16);
      });
      if (wide) y += row + width * 0.008;
    }
    const height = Math.ceil(y - (wide ? width * 0.008 : 16));
    canvas.style.height = `${height}px`;
    ratio = dpr(width, height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    faces.clear();
    // A resize keeps the letters where they were heading.
    tiles.forEach((t, i) => (t.at = t.to = t.from = t.next = old[i]?.to ?? " "));
    tiles.forEach((t) => paint(t, 0));
    if (!still) void ahead();
  };

  return {
    /** Turn to these words. Blank tiles that stay blank never move. */
    show(next: Row[], on: boolean) {
      const arriving = on && !lit; // the whole board rattles in, row by row; later changes are quick
      lit = on;
      rows = next;
      if (!tiles.length) lay();
      const now = performance.now();
      let i = 0;
      next.forEach((r, ri) => {
        let col = 0;
        for (const q of r.groups) {
          for (let k = 0; k < q.size; k++, col++) {
            const t = tiles[i++];
            const ch = (on && q.text.toUpperCase()[k]) || " ";
            if (t.to === ch) continue;
            t.to = ch;
            if (still) {
              t.at = t.from = t.next = ch;
              t.left = 0;
              paint(t, now);
              continue;
            }
            const known = DRUM.includes(ch);
            t.from = t.at;
            t.left = known ? 3 + ((col * 7 + ri * 3) % 4) : 1;
            t.next = t.left === 1 ? ch : DRUM[(DRUM.indexOf(ch) - t.left + 1 + DRUM.length * 2) % DRUM.length];
            t.start = now + (arriving ? ri * 130 + col * 26 : col * 22);
          }
        }
      });
      if (!raf && !still) raf = requestAnimationFrame(frame);
    },
    resize() {
      const w = canvas.parentElement!.clientWidth;
      if (!w || w === width) return;
      width = w;
      if (rows.length) lay();
    },
    /** The site's own typeface, once it has loaded. */
    setFont(f: string) {
      const same = f === font && loaded;
      font = f;
      loaded = document.fonts.check(`700 20px ${f}`);
      if (same) return;
      faces.clear();
      tiles.forEach((t) => paint(t, performance.now()));
      if (!still) void ahead();
    },
    dispose() {
      batch++;
      cancelAnimationFrame(raf);
    },
  };
}
