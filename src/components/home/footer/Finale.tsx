"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { projects } from "@/content/projects";
import { ProjectLink } from "@/components/chrome/Links";
import { crispDpr } from "@/lib/crisp";
import { prefersReducedMotion } from "@/lib/hooks";
import { RayaChat } from "./AskRaya";
import { box, hit, step, type Body, type Grab } from "./physics";

/**
 * THE FINALE (25 Dec 2026, the owner's pick: "all mix, and creative"). Three ideas played as one
 * scene around him, drawn in ink, standing in the middle:
 *   the drop         the letters of his name fall in and pile up at his feet;
 *   the living name  they spring up behind him as nine tall letters that rise and fall like sound
 *                    bars, stretch under a finger or cursor, and jump when you scroll;
 *   the orbit        his projects swing in and circle him, in front and behind. Swipe to spin,
 *                    tap one to bring it round, tap the front one (or its card) to open it.
 * Press him and everything tumbles into a heap you can grab and throw; left alone for a few seconds
 * it flies back up. So it is never still, and nobody has to do anything for it to play.
 *
 * One loop, only while on screen. The letters are drawn on a canvas (crisp at any stretch), the
 * projects are images moved by transform, and the physics (physics.ts) runs only during a drop.
 * Vertical swipes always scroll the page, except on a piece you've picked up. Reduced motion: one
 * still composition. The scene is decoration to a screen reader: every project is a link in the strip below.
 */

const SHORT = ["RAYA", "ESP32 Home", "EV Charging", "INFINOS", "Telemetry", "Brain Matrix", "SIMPLEIN", "AI 3D Studio"];
const DEEP = [212, 67, 15];
const CREAM = [255, 243, 232];
const IDLE = 6500; // how long a heap is left alone before it flies back up
const TAU = Math.PI * 2;

type Pose = { x: number; y: number; a: number; sx: number; sy: number };
/** `up`: 0 lying in the heap, 1 in its place in the show. `from`: the heap pose it leaves when it goes up. */
type Item = { body: Body; up: number; wait: number; from: Pose; size: number };
type Letter = Item & { ch: string; l: number; asc: number; w: number; h: number; x: number; cw: number; s: number; v: number };
type Planet = Item & { el: HTMLElement; z: number };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const backOut = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const zero = (): Pose => ({ x: 0, y: 0, a: 0, sx: 1, sy: 1 });

export function Finale({ name, time }: { name: string; time: string | null }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drop = useRef<() => void>(() => {});
  const [front, setFront] = useState(0);
  const [heap, setHeap] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = stage.current!;
    const cv = canvas.current!;
    const g = cv.getContext("2d");
    if (!g) return;
    const still = prefersReducedMotion();
    const off = new AbortController();
    const { signal } = off;
    const font = `800 200px ${getComputedStyle(el).fontFamily}`;

    let W = 1;
    let H = 1;
    let floor = 1;
    let dpr = 1;
    let letters: Letter[] = [];
    const planets: Planet[] = Array.from(el.querySelectorAll<HTMLElement>("[data-planet]")).map((n) => ({ el: n, z: 0, body: box(0, 0, 40, 30), up: 0, wait: 0, from: zero(), size: 1 }));
    let walls: Body[] = [];
    let falling = false;
    let first = true; // the opening drop: letters only, and it ends sooner
    let since = 0;
    let T = 0;
    let turn = -1.2;
    let spin = 0.33;
    let nearest = -1;
    let grab: Grab | null = null;
    let point: { x: number; y: number } | null = null;
    let swipe: { x: number; y: number; id: number; moved: number } | null = null;
    let rx = 1;
    let ry = 1;
    let cy = 1;
    let planetW = 1;

    const layout = () => {
      const r = el.getBoundingClientRect();
      W = r.width;
      H = r.height;
      floor = H - 30; // the strip's rounded top overlaps the last 30 px
      dpr = crispDpr(W, H, 1_700_000);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      const phone = W < 768;
      rx = phone ? W * 0.66 : Math.min(W * 0.36, 640);
      ry = phone ? H * 0.1 : rx * 0.2;
      cy = floor - H * (phone ? 0.31 : 0.27);
      planetW = phone ? 184 : Math.min(290, W * 0.19);
      walls = [box(W / 2, floor + 200, W, 200, true), box(-100, 0, 100, 5000, true), box(W + 100, 0, 100, 5000, true)];

      g.font = font;
      const old = letters;
      const pad = phone ? 8 : W * 0.03;
      const gap = phone ? 3 : W * 0.006;
      const weights: number[] = [...name].map((c) => (c === "I" ? 0.45 : 1));
      const col = (W - pad * 2 - gap * (name.length - 1)) / weights.reduce((a, b) => a + b);
      const size = Math.min(phone ? W * 0.315 : W * 0.15, 220) / 200;
      let x = pad;
      letters = [...name].map((ch, i) => {
        const m = g.measureText(ch);
        const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        const o = old[i];
        const L: Letter = { ch, l: m.actualBoundingBoxLeft, asc: m.actualBoundingBoxAscent, w, h, x, cw: col * weights[i], s: o?.s ?? 0.5, v: 0, size, body: box(o?.body.x ?? 0, o?.body.y ?? -500, (w * size) / 2 + 4, (h * size) / 2 + 4), up: o?.up ?? 0, wait: 0, from: o?.from ?? zero() };
        x += L.cw + gap;
        return L;
      });
      planets.forEach((p, i) => {
        p.size = (phone ? 94 : 150) / planetW;
        const ratio = p.el.offsetHeight / Math.max(1, p.el.offsetWidth) || 0.75;
        Object.assign(p.body, box(p.body.x, p.body.y, (planetW * p.size * 0.94) / 2, (planetW * p.size * ratio * 0.86) / 2));
        p.el.style.width = `${planetW}px`;
        if (first) p.from = { x: i % 2 ? -planetW : W + planetW, y: cy - H * (0.05 + (i % 3) * 0.12), a: (i % 3) - 1, sx: 0.6, sy: 0.6 };
      });
    };

    /** Where each piece belongs in the show, right now. */
    const letterPose = (L: Letter): Pose => {
      const h = Math.max(24, L.s * (floor - Math.min(150, H * 0.18)));
      return { x: L.x + L.cw / 2, y: floor - h / 2, a: 0, sx: L.cw / L.w, sy: h / L.h };
    };
    const planetPose = (p: Planet, i: number): Pose => {
      const th = turn + (i / planets.length) * TAU;
      const d = Math.sin(th);
      const x = Math.cos(th) * rx;
      p.z = d;
      const k = (0.62 + 0.38 * d) * (W < 768 ? 1 : 0.95);
      return { x: W / 2 + x + d * ry * 0.12, y: cy + d * ry - x * 0.12 + Math.sin(T * 1.6 + i * 1.7) * 5, a: Math.sin(T * 1.1 + i) * 0.03, sx: k, sy: k };
    };
    const now = (it: Item, show: Pose): Pose => {
      const e = it.up >= 1 ? 1 : it.up <= 0 ? 0 : backOut(it.up);
      const f = it.from;
      return { x: mix(f.x, show.x, e), y: mix(f.y, show.y, e), a: mix(f.a, show.a, e), sx: mix(f.sx, show.sx, e), sy: mix(f.sy, show.sy, e) };
    };

    const draw = () => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.font = font;
      g.lineJoin = "round";
      for (const L of letters) {
        const q = now(L, letterPose(L));
        const lit = Math.max(1 - clamp(L.up), smooth(0.5, 0.98, L.s));
        g.setTransform(dpr * Math.cos(q.a) * q.sx, dpr * Math.sin(q.a) * q.sx, -dpr * Math.sin(q.a) * q.sy, dpr * Math.cos(q.a) * q.sy, dpr * q.x, dpr * q.y);
        const edge = (1 - clamp(L.up * 1.6)) * 9;
        if (edge > 0.2) {
          g.strokeStyle = "#140F0B";
          g.lineWidth = edge / L.size;
          g.strokeText(L.ch, L.l - L.w / 2, L.asc - L.h / 2);
        }
        g.fillStyle = `rgb(${DEEP.map((c, k) => Math.round(mix(c, CREAM[k], lit))).join()})`;
        g.fillText(L.ch, L.l - L.w / 2, L.asc - L.h / 2);
      }
      let best = 0;
      planets.forEach((p, i) => {
        const q = now(p, planetPose(p, i));
        p.el.style.transform = `translate3d(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${q.a.toFixed(4)}rad) scale(${q.sx.toFixed(4)})`;
        const z = p.up < 0.55 ? "40" : p.z > 0 ? String(20 + Math.round(p.z * 9)) : String(2 + Math.round((p.z + 1) * 5));
        if (p.el.style.zIndex !== z) p.el.style.zIndex = z;
        if (p.z > planets[best].z) best = i;
      });
      cv.style.zIndex = letters.some((L) => L.up < 0.45) ? "30" : "1";
      if (best !== nearest) setFront((nearest = best));
    };

    const lie = (it: Item) => {
      const b = it.body;
      it.from = { x: b.x, y: b.y, a: b.a, sx: it.size, sy: it.size };
    };
    /** Everything lets go, from exactly where it is. */
    const fall = () => {
      if (falling || still) return;
      const go = (it: Item, show: Pose, k: number) => {
        const q = now(it, show);
        Object.assign(it.body, { x: q.x, y: Math.min(q.y, floor - it.body.hh - 4), a: q.a, vx: (q.x - W / 2) * 0.5 + ((k * 53) % 7) * 40 - 120, vy: -380 - ((k * 37) % 5) * 70, w: ((k * 29) % 7) - 3 });
        it.up = 0;
        lie(it);
      };
      letters.forEach((L, i) => go(L, letterPose(L), i));
      planets.forEach((p, i) => go(p, planetPose(p, i), i + 9));
      falling = true;
      first = false;
      since = performance.now();
      setHeap(true);
    };
    drop.current = fall;
    const rise = () => {
      falling = false;
      grab = null;
      setHeap(false);
      const turnOf = (a: number) => a - Math.round(a / TAU) * TAU; // the short way back upright
      letters.forEach((L, i) => {
        L.body.a = turnOf(L.body.a);
        lie(L);
        L.wait = i * 0.045;
      });
      planets.forEach((p, i) => {
        if (!first) {
          p.body.a = turnOf(p.body.a);
          lie(p);
        }
        p.wait = 0.25 + i * 0.07;
      });
      first = false;
      delete el.dataset.opening;
    };

    // ── the loop
    let raf = 0;
    let last = 0;
    let settled = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.033, last ? (t - last) / 1000 : 1 / 60);
      last = t;
      T += dt;
      if (falling) {
        const bodies = first ? letters.map((L) => L.body) : [...letters, ...planets].map((i) => i.body);
        if (settled < 20 || grab) {
          let v = 0;
          for (let i = 0; i < 3; i++) v = step(bodies, walls, grab, dt / 3);
          settled = v < 14 ? settled + 1 : 0;
        }
        for (const it of first ? letters : [...letters, ...planets]) lie(it);
        if (grab) since = t;
        if (t - since > (first ? 2300 : IDLE)) {
          settled = 0;
          rise();
        }
      } else {
        for (const it of [...letters, ...planets]) {
          if (it.wait > 0) it.wait -= dt;
          else if (it.up < 1) it.up = Math.min(1, it.up + dt / 0.85);
        }
        if (!swipe) {
          spin += (0.33 * (Math.sign(spin) || 1) - spin) * Math.min(1, dt * 1.8);
          turn += spin * dt;
        }
      }
      // The living name: a slow wave, a finger's pull, a spring.
      letters.forEach((L, i) => {
        let to = 0.55 + 0.21 * Math.sin(T * 1.7 + i * 0.75) + 0.1 * Math.sin(T * 2.9 - i * 1.3);
        if (point && !falling) {
          const d = (point.x - L.x - L.cw / 2) / Math.max(90, W * 0.13);
          const pull = Math.exp(-d * d);
          to = to * (1 - pull) + pull * clamp((floor - point.y) / (floor - 90), 0.14, 1);
        }
        L.v += ((to - L.s) * 150 - L.v * 11) * dt;
        L.s = clamp(L.s + L.v * dt, 0.06, 1.12);
      });
      draw();
    };

    // ── input
    const at = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const take = (x: number, y: number) => {
      for (const it of [...planets].reverse()) {
        const p = hit(it.body, x, y);
        if (p) return { body: it.body, lx: p[0], ly: p[1], x, y };
      }
      for (const L of [...letters].reverse()) {
        const p = hit(L.body, x, y);
        if (p) return { body: L.body, lx: p[0], ly: p[1], x, y };
      }
      return null;
    };
    const ui = (e: Event) => (e.target as Element).closest("[data-ui]");
    if (!still) {
      // A finger on a fallen piece moves the piece; anywhere else it scrolls the page.
      el.addEventListener("touchstart", (e) => {
        if (!falling || first || ui(e)) return;
        const p = at(e.touches[0]);
        if (take(p.x, p.y)) e.preventDefault();
      }, { passive: false, signal });
      el.addEventListener("pointerdown", (e) => {
        if (ui(e)) return;
        const p = at(e);
        if (falling && !first) {
          grab = take(p.x, p.y);
          if (grab) {
            settled = 0;
            el.setPointerCapture(e.pointerId);
          }
          return;
        }
        point = p;
        swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
      }, { signal });
      el.addEventListener("pointermove", (e) => {
        const p = at(e);
        if (grab) {
          grab.x = p.x;
          grab.y = p.y;
          return;
        }
        if (e.pointerType === "mouse" || swipe) point = p;
        if (!swipe || e.pointerId !== swipe.id) return;
        const dx = e.clientX - swipe.x;
        swipe.x = e.clientX;
        swipe.moved += Math.abs(dx);
        turn -= (dx / rx) * 0.95;
        spin = clamp(mix(spin, (-dx / rx) * 0.95 * 60, 0.4), -5, 5);
      }, { signal });
      const up = (e: PointerEvent) => {
        grab = null;
        if (swipe && swipe.moved > 8) el.dataset.swiped = "";
        swipe = null;
        if (e.pointerType !== "mouse") point = null;
        window.setTimeout(() => delete el.dataset.swiped, 60); // a swipe is not a tap
      };
      el.addEventListener("pointerup", up, { signal });
      el.addEventListener("pointercancel", up, { signal });
      el.addEventListener("pointerleave", () => (point = null), { signal });
      // Tapping a project in the ring brings it round to the front.
      el.addEventListener("click", (e) => {
        const n = (e.target as Element).closest<HTMLElement>("[data-planet]");
        if (!n || falling || "swiped" in el.dataset) return;
        const i = Number(n.dataset.planet);
        if (i === nearest) return el.querySelector<HTMLAnchorElement>("[data-front]")?.click();
        const th = turn + (i / planets.length) * TAU;
        const d = Math.atan2(Math.sin(Math.PI / 2 - th), Math.cos(Math.PI / 2 - th));
        spin = d * 2.1;
      }, { signal });
      // Arriving with speed makes the letters jump.
      let y0 = window.scrollY;
      window.addEventListener("scroll", () => {
        const d = window.scrollY - y0;
        y0 = window.scrollY;
        if (raf) letters.forEach((L, i) => (L.v += clamp(d * 0.012 * (0.6 + ((i * 7) % 5) * 0.2), -1.6, 1.6)));
      }, { passive: true, signal });
    }

    // ── life: set up when the font is in, run only while on screen
    let alive = true;
    let io: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    document.fonts.load(font, name).then(() => {
      if (!alive) return;
      layout();
      if (still) {
        T = 1.1;
        letters.forEach((L, i) => {
          L.up = 1;
          L.s = 0.55 + 0.21 * Math.sin(T * 1.7 + i * 0.75);
        });
        planets.forEach((p) => (p.up = 1));
        draw();
      }
      el.dataset.ready = "";
      let w = W;
      ro = new ResizeObserver(() => {
        // Phones change the height as their address bar slides: only a new width starts over.
        const r = el.getBoundingClientRect();
        if (Math.abs(r.width - w) < 1 && Math.abs(r.height - H) < 1) return;
        w = r.width;
        layout();
        if (still) draw();
      });
      ro.observe(el);
      if (still) return;
      let seen = false;
      io = new IntersectionObserver(([e]) => {
        el.toggleAttribute("data-live", e.isIntersecting);
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        if (!e.isIntersecting) return;
        if (!seen && e.intersectionRatio < 0.3) return;
        if (!seen) {
          seen = true;
          falling = true;
          el.dataset.opening = "";
          since = performance.now();
          letters.forEach((L, i) => Object.assign(L.body, { x: clamp(L.x + L.cw / 2, L.body.hw + 6, W - L.body.hw - 6), y: -80 - ((i * 5) % 9) * 95, a: (((i * 37) % 7) - 3) * 0.12, vx: 0, vy: 420, w: (((i * 53) % 5) - 2) * 0.7 }));
        }
        raf = requestAnimationFrame(tick);
      }, { threshold: [0, 0.3] });
      io.observe(el);
    });
    return () => {
      alive = false;
      off.abort();
      io?.disconnect();
      ro?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [name]);

  // Escape closes the chat.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div ref={stage} data-heap={heap || undefined} data-open={open || undefined} className="fin relative isolate select-none overflow-hidden">
      <div className="fin-head pointer-events-none absolute inset-x-[var(--gutter)] top-[clamp(4.6rem,9svh,6.5rem)] z-[45]">
        <h2 id="footer-title" className="t-name text-[clamp(2.9rem,7.4vw,7rem)] leading-[0.86] tracking-[-0.05em]">
          <span data-line="show">
            See you <span className="text-cream">around.</span>
          </span>
          <span data-line="heap" aria-hidden="true">
            Go on, <span className="text-cream">throw one.</span>
          </span>
        </h2>
      </div>

      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

      {/* Him, in ink. Press him and it all comes down. */}
      <button type="button" data-him onClick={() => !stage.current?.hasAttribute("data-swiped") && drop.current()} aria-label="Suchindra, drawn in ink. Press him to make his name and projects tumble down." className="fin-him absolute bottom-[1.4rem] left-1/2 z-[15]">
        <span className="fin-body relative block h-full">
          {[0, 1, 2].map((t) => (
            <Image key={t} src={`/footer/hero/take${t}.webp`} alt="" width={684} height={2300} unoptimized draggable={false} className={`fin-take h-full w-auto ${t ? "absolute inset-0" : ""}`} style={{ ["--t" as string]: t }} />
          ))}
        </span>
      </button>

      <div aria-hidden="true">
        {projects.map((p, i) => (
          <div key={p.slug} data-planet={i} className="fin-planet absolute left-0 top-0">
            <Image src={`/bench/${p.slug}.webp`} alt="" width={1000} height={760} sizes="(max-width: 767px) 184px, 290px" draggable={false} className="block h-auto w-full" />
          </div>
        ))}
      </div>

      {/* The project in front. (Every project is also a plain link in the strip below.) */}
      <div data-ui className="fin-card absolute bottom-[3.4rem] left-1/2 z-[46]" aria-hidden="true">
        <ProjectLink key={front} data-front href={`/projects/${projects[front].slug}`} tabIndex={-1} className="fin-card-in chunky flex items-center gap-3.5 whitespace-nowrap rounded-[18px] py-2 pl-4 pr-2 shadow-[0_7px_0_var(--color-ink)]">
          <span className="text-[1.2rem] font-extrabold tracking-[-0.04em]">{SHORT[front]}</span>
          <span className="pill-ink t-label min-h-10">Open →</span>
        </ProjectLink>
      </div>

      <button type="button" data-ui onClick={() => setOpen(true)} className="fin-ask t-label absolute right-[var(--gutter)] top-[clamp(4.9rem,9.4svh,6.8rem)] z-[46] inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-3.5 py-2 text-ink">
        <span aria-hidden="true" className="size-2 rounded-full bg-pop" /> Ask RAYA<span className="max-sm:sr-only"> about me</span>
      </button>

      {/* The scene dims and RAYA's chat slides in. */}
      <div aria-hidden="true" data-ui onClick={() => setOpen(false)} className="fin-dim absolute inset-0 z-[50]" />
      <div data-ui className="fin-panel absolute bottom-12 right-4 top-4 z-[51] w-[min(24rem,calc(100%-2rem))]">{open && <RayaChat time={time} onClose={() => setOpen(false)} />}</div>
    </div>
  );
}
