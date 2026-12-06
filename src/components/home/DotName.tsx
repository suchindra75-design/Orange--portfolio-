"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { site } from "@/content/site";

const CREAM: [number, number, number] = [255, 243, 232];
const POP: [number, number, number] = [238, 84, 24];
const HEAT = 4; // heat levels: cream → orange
const SHINE = 3; // brightness levels for the passing wave

/**
 * THE FOOTER'S FINALE: BREAK IT IF YOU CAN.
 * On an ink panel, his name is built from a few thousand LED dots on a faint dot board.
 *   - When the panel arrives, the dots fly in from everywhere and assemble the name.
 *   - The cursor (or a finger dragged sideways) smashes through it: dots scatter, glow orange
 *     with how far they've been knocked, and spring back home.
 *   - A click or tap fires a shockwave. A meter says how much of the name is broken right now.
 *   - Left alone, a wave of light keeps running across the board.
 * Canvas 2D, a few thousand points, no library; it only runs while on screen. Reduced motion:
 * the name is drawn once, whole and still, and the meter and hint are hidden.
 */
export function DotName({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);
  const [broken, setBroken] = useState(0);
  const [live, setLive] = useState(false);
  const email = site.links.find((l) => l.label === "Email");

  useEffect(() => {
    const el = ref.current!;
    const canvas = canvasRef.current!;
    const word = wordRef.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = prefersReducedMotion();

    let W = 0;
    let H = 0;
    let dpr = 1;
    let gap = 6;
    let n = 0;
    // Dots, struct-of-arrays: home, position, velocity.
    let hx = new Float32Array(0);
    let hy = new Float32Array(0);
    let px = new Float32Array(0);
    let py = new Float32Array(0);
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let board: HTMLCanvasElement | null = null;
    const fills: string[] = [];
    for (let h = 0; h < HEAT; h++)
      for (let s = 0; s < SHINE; s++) {
        const k = h / (HEAT - 1);
        const a = 0.62 + (s / (SHINE - 1)) * 0.38;
        const c = CREAM.map((v, i) => Math.round(v + (POP[i] - v) * k));
        fills.push(`rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(2)})`);
      }

    /** Lays the dots out on the printed word: one dot per grid cell that the letters cover. */
    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = el.clientWidth;
      H = el.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      gap = Math.max(4.5, Math.min(8, W / 210));
      // The word, rasterised where the printed word sits.
      const off = document.createElement("canvas");
      off.width = Math.ceil(W);
      off.height = Math.ceil(H);
      const o = off.getContext("2d")!;
      const box = el.getBoundingClientRect();
      const r = word.getBoundingClientRect();
      const cs = getComputedStyle(word);
      o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ("letterSpacing" in o) (o as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
      o.textAlign = "center";
      o.textBaseline = "alphabetic";
      const text = (word.textContent ?? "").toUpperCase();
      const m = o.measureText(text);
      const base = r.top - box.top + (r.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      o.fillStyle = "#000";
      o.fillText(text, r.left - box.left + r.width / 2, base);
      const img = o.getImageData(0, 0, off.width, off.height).data;
      const xs: number[] = [];
      const ys: number[] = [];
      for (let y = gap / 2; y < H; y += gap)
        for (let x = gap / 2; x < W; x += gap) {
          if (img[(Math.floor(y) * off.width + Math.floor(x)) * 4 + 3] > 128) {
            xs.push(x);
            ys.push(y);
          }
        }
      n = xs.length;
      hx = Float32Array.from(xs);
      hy = Float32Array.from(ys);
      px = Float32Array.from(xs);
      py = Float32Array.from(ys);
      vx = new Float32Array(n);
      vy = new Float32Array(n);
      // The board: every cell, faint, drawn once.
      board = document.createElement("canvas");
      board.width = canvas.width;
      board.height = canvas.height;
      const b = board.getContext("2d")!;
      b.scale(dpr, dpr);
      b.fillStyle = "rgba(255,243,232,0.06)";
      const d = gap * 0.42;
      for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) b.fillRect(x - d / 2, y - d / 2, d, d);
    };

    const buckets: number[][] = fills.map(() => []);
    const draw = (t: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (board) ctx.drawImage(board, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const b of buckets) b.length = 0;
      const wave = (t / 1000) * 0.9;
      for (let i = 0; i < n; i++) {
        const dx = px[i] - hx[i];
        const dy = py[i] - hy[i];
        const off = Math.sqrt(dx * dx + dy * dy);
        const h = Math.min(HEAT - 1, Math.floor(off / 14));
        // The wave of light: a slow diagonal band crossing the board.
        const ph = Math.sin((hx[i] / W) * 5.5 - (hy[i] / H) * 2 - wave * 3.2);
        const s = ph > 0.55 ? 2 : ph > -0.2 ? 1 : 0;
        buckets[h * SHINE + s].push(i);
      }
      const d = gap * 0.72;
      for (let k = 0; k < fills.length; k++) {
        const list = buckets[k];
        if (!list.length) continue;
        ctx.fillStyle = fills[k];
        for (const i of list) ctx.fillRect(px[i] - d / 2, py[i] - d / 2, d, d);
      }
    };

    build();
    document.fonts.ready.then(() => {
      build();
      draw(0);
    });
    draw(0);
    el.toggleAttribute("data-drawn", true); // the dots stand in for the printed word from here
    if (reduced) {
      const ro = new ResizeObserver(() => {
        build();
        draw(0);
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    // The cursor, as a smasher whose strength comes from how fast it moves.
    const cur = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0, on: false };
    const R = () => Math.max(60, Math.min(130, W * 0.075));
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      const now = performance.now();
      const dt = Math.max(8, now - cur.t);
      if (cur.on) {
        cur.vx = ((p.x - cur.x) / dt) * 16;
        cur.vy = ((p.y - cur.y) / dt) * 16;
      }
      cur.x = p.x;
      cur.y = p.y;
      cur.t = now;
      cur.on = true;
    };
    const onLeave = () => {
      cur.on = false;
      cur.x = cur.y = -9999;
    };
    const shock = (x: number, y: number, power: number) => {
      const reach = R() * 2.6;
      for (let i = 0; i < n; i++) {
        const dx = px[i] - x;
        const dy = py[i] - y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d > reach) continue;
        const f = (1 - d / reach) * power * (0.7 + Math.random() * 0.6);
        vx[i] += (dx / d) * f;
        vy[i] += (dy / d) * f - f * 0.25;
      }
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      const p = at(e);
      shock(p.x, p.y, 34);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointercancel", onLeave);
    el.addEventListener("pointerdown", onDown);

    // The arrival: every dot starts somewhere random and flies home.
    const scatter = () => {
      for (let i = 0; i < n; i++) {
        px[i] = Math.random() * W;
        py[i] = Math.random() < 0.5 ? -20 - Math.random() * H * 0.6 : H + 20 + Math.random() * H * 0.6;
        vx[i] = (Math.random() - 0.5) * 6;
        vy[i] = 0;
      }
    };

    let raf = 0;
    let prev = 0;
    let meterAt = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const k = Math.min(2, prev ? (t - prev) / 16.67 : 1); // frames at 60 fps
      prev = t;
      const rad = R();
      const speed = Math.hypot(cur.vx, cur.vy);
      const push = Math.min(46, 6 + speed * 0.9);
      let loose = 0;
      for (let i = 0; i < n; i++) {
        let ax = (hx[i] - px[i]) * 0.045;
        let ay = (hy[i] - py[i]) * 0.045;
        if (cur.on) {
          const dx = px[i] - cur.x;
          const dy = py[i] - cur.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < rad * rad) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / rad) * push * 0.22;
            ax += (dx / d) * f + cur.vx * 0.012 * (1 - d / rad);
            ay += (dy / d) * f + cur.vy * 0.012 * (1 - d / rad);
          }
        }
        vx[i] = (vx[i] + ax * k) * Math.pow(0.86, k);
        vy[i] = (vy[i] + ay * k) * Math.pow(0.86, k);
        px[i] += vx[i] * k;
        py[i] += vy[i] * k;
        const ox = px[i] - hx[i];
        const oy = py[i] - hy[i];
        if (ox * ox + oy * oy > 144) loose++;
      }
      cur.vx *= 0.85;
      cur.vy *= 0.85;
      draw(t);
      if (t - meterAt > 180) {
        meterAt = t;
        setBroken(n ? Math.round((loose / n) * 100) : 0);
      }
    };

    let arrived = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(raf);
        raf = 0;
        prev = 0;
        if (!entry.isIntersecting) return;
        setLive(true);
        if (!arrived && entry.intersectionRatio >= 0.35) {
          arrived = true;
          scatter();
        }
        raf = requestAnimationFrame(loop);
      },
      { threshold: [0, 0.35] },
    );
    io.observe(el);
    const ro = new ResizeObserver(() => {
      build();
      draw(performance.now());
    });
    ro.observe(el);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointercancel", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.toggleAttribute("data-drawn", false);
    };
  }, []);

  return (
    <div className="dotname relative overflow-hidden bg-ink text-cream" data-live={live || undefined}>
      <div className="relative z-[2] flex items-start justify-between gap-4 px-[var(--gutter)] pt-[clamp(1.5rem,4svh,2.5rem)]">
        <p className="t-label text-cream/80">Break it if you can.</p>
        <p className="dotname-meter t-label tabular-nums text-cream/80" aria-hidden="true">
          <span className="text-pop">{String(broken).padStart(2, "0")}%</span> broken
        </p>
      </div>
      <div ref={ref} className="relative h-[clamp(190px,32vw,560px)] touch-pan-y select-none">
        {/* The printed name: the dots are laid out on it, and it shows if the canvas can't run. */}
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <span ref={wordRef} className="dotname-word t-name inline-block whitespace-nowrap uppercase leading-[1]">
            {name}
          </span>
        </div>
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      </div>
      <div className="relative z-[2] flex flex-wrap items-center justify-between gap-4 px-[var(--gutter)] pb-[clamp(1.5rem,4svh,2.5rem)]">
        <p className="dotname-hint t-label text-cream/70">
          <span className="dotname-hint-fine">Swipe through it. Click for a shockwave.</span>
          <span className="dotname-hint-touch">Drag sideways through it. Tap for a shockwave.</span>
        </p>
        {email?.href && (
          <a href={email.href} className="t-label inline-flex items-center gap-2 rounded-full border-2 border-cream px-4 py-2.5 font-bold text-cream transition-colors hover:bg-cream hover:text-ink">
            Start a project <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </div>
  );
}
