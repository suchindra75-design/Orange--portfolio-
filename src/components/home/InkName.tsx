"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { createInk, type Ink } from "./fluid/sim";

const BG = "#EE5418";
const CREAM = "#FFF3E8";
const INK = "#140F0B";

/**
 * THE FOOTER'S FINALE: STIR THE INK.
 * His name, printed enormous in cream on orange, floating on a real-time fluid (fluid/sim.ts).
 * Move the cursor (or drag a finger sideways) and you stir it: ink and cream pour in behind the
 * pointer, the water swirls, and the letters smear and bleed along the current, then slowly pull
 * themselves back into the name. A click or tap throws a splash. Left alone, a slow current keeps
 * drifting across it. When the panel arrives it lands with three splashes.
 *
 * It only runs while on screen. Reduced motion, no WebGL2, or a lost GPU context: the printed
 * name (the same type, in the same place) is all there is.
 */
export function InkName({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const el = ref.current!;
    const canvas = canvasRef.current!;
    const word = wordRef.current!;
    if (prefersReducedMotion()) return;

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(2, Math.round(el.clientWidth * dpr));
      canvas.height = Math.max(2, Math.round(el.clientHeight * dpr));
      return dpr;
    };
    let dpr = fit();
    let ink: Ink | null = null;
    try {
      ink = createInk(canvas, { bg: BG, name: CREAM, ink: INK, cream: CREAM });
    } catch {
      ink = null;
    }
    if (!ink) return; // the printed name stays

    // The name texture: the printed word, measured where it sits, drawn at the same size and place.
    const drawName = (ctx: CanvasRenderingContext2D) => {
      const box = el.getBoundingClientRect();
      const r = word.getBoundingClientRect();
      const cs = getComputedStyle(word);
      const size = parseFloat(cs.fontSize) * dpr;
      ctx.font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
      if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * dpr}px`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const text = cs.textTransform === "uppercase" ? (word.textContent ?? "").toUpperCase() : (word.textContent ?? "");
      const m = ctx.measureText(text);
      const a = m.fontBoundingBoxAscent;
      const d = m.fontBoundingBoxDescent;
      const top = (r.top - box.top) * dpr;
      const baseline = top + (r.height * dpr - (a + d)) / 2 + a;
      ctx.fillStyle = "#000";
      ctx.fillText(text, (r.left - box.left + r.width / 2) * dpr, baseline);
    };
    const paintName = () => ink!.setName((ctx) => drawName(ctx));
    document.fonts.ready.then(() => ink && paintName());
    paintName();

    // Input: every stroke stirs; a press splashes. The current keeps going when you stop.
    let last: { x: number; y: number } | null = null;
    let idleSince = performance.now();
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      if (last) ink!.stir(p.x, p.y, p.x - last.x, p.y - last.y, e.pointerType === "mouse" ? 1 : 1.3);
      last = p;
      idleSince = performance.now();
    };
    const onLeave = () => {
      last = null;
    };
    const onDown = (e: PointerEvent) => {
      const p = at(e);
      ink!.splash(p.x, p.y, e.pointerType === "mouse" ? 1 : 0.8);
      last = p;
      idleSince = performance.now();
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointercancel", onLeave);
    el.addEventListener("pointerdown", onDown);

    // The loop: only while the panel is near the screen.
    let raf = 0;
    let prev = 0;
    let ghost: { x: number; y: number } | null = null;
    let arrived = false;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(1 / 30, prev ? (t - prev) / 1000 : 1 / 60);
      prev = t;
      // Left alone, a slow current wanders across the name.
      if (performance.now() - idleSince > 1600) {
        const s = t / 1000;
        const g = { x: 0.5 + 0.4 * Math.sin(s * 0.33), y: 0.52 + 0.2 * Math.sin(s * 0.61 + 1.3) };
        if (ghost) ink!.stir(g.x, g.y, g.x - ghost.x, g.y - ghost.y, 0.2);
        ghost = g;
      } else ghost = null;
      ink!.frame(dt);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(raf);
        raf = 0;
        prev = 0;
        if (!entry.isIntersecting) return;
        raf = requestAnimationFrame(loop);
        setRunning(true);
        if (!arrived && entry.intersectionRatio > 0.35) {
          // It lands: three splashes across the name, left to right.
          arrived = true;
          [0.24, 0.5, 0.76].forEach((x, i) => window.setTimeout(() => ink?.splash(x, 0.5 + (i % 2 ? -0.08 : 0.06), 1.1), 120 + i * 170));
        }
      },
      { threshold: [0, 0.35] },
    );
    io.observe(el);

    const ro = new ResizeObserver(() => {
      dpr = fit();
      ink!.resize();
      paintName();
    });
    ro.observe(el);

    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
      setRunning(false);
    };
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointercancel", onLeave);
      el.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("webglcontextlost", lost);
      ink?.dispose();
      ink = null;
    };
  }, []);

  return (
    <div ref={ref} className="ink-panel relative h-[clamp(300px,40vw,680px)] select-none overflow-hidden bg-pop" data-running={running || undefined}>
      {/* The printed name: what shows before the ink runs, and instead of it. */}
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
        <span ref={wordRef} className="ink-word t-name inline-block whitespace-nowrap uppercase leading-[1] text-cream">
          {name}
        </span>
      </div>
      <canvas ref={canvasRef} aria-hidden="true" className="ink-canvas absolute inset-0 h-full w-full" />
      <p className="ink-hint t-label pointer-events-none absolute bottom-5 left-[var(--gutter)] text-ink/80">
        <span className="ink-hint-fine">Move to stir the ink. Click to splash.</span>
        <span className="ink-hint-touch">Drag sideways to stir. Tap to splash.</span>
      </p>
    </div>
  );
}
