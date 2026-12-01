"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { site } from "@/content/site";
import { createInk, rgb, type Ink, type RGB } from "./fluid/sim";

const BG = "#EE5418";
const CREAM = "#FFF3E8";

/** The inks you can pick: his own colours and his projects' (RAYA's teal, the amber, Brain Matrix's plum). */
const INKS: { id: string; label: string; swatch: string[]; pour: string[] }[] = [
  { id: "ink", label: "Ink and cream", swatch: ["#140F0B", CREAM], pour: ["#140F0B", "#140F0B", CREAM] },
  { id: "teal", label: "Teal", swatch: ["#2F8F78"], pour: ["#2F8F78", "#5FB8A0"] },
  { id: "amber", label: "Amber", swatch: ["#FFD86B"], pour: ["#FFD86B", "#FFB26B"] },
  { id: "plum", label: "Plum", swatch: ["#6E1F33"], pour: ["#6E1F33", "#9A2E46"] },
];
const POURS = INKS.map((k) => k.pour.map(rgb));

/**
 * THE FOOTER'S FINALE: STIR THE INK.
 * His name, printed enormous in cream on orange, floating on a real-time fluid (fluid/sim.ts).
 *   - Move the cursor (or drag a finger sideways) and you stir it: ink pours in behind the pointer,
 *     the water swirls, and the letters smear and tear along the current, then pull themselves
 *     back into the name. A click or tap throws a splash.
 *   - Pick your ink: ink and cream, or one of his projects' colours.
 *   - Every few seconds a drop falls from the top and bursts into the name; a slow current keeps
 *     the edges moving when nobody's touching it. It lands with three splashes when it arrives.
 *   - "Say hello" is a real email link that leans toward the cursor and splashes when you reach it.
 *
 * It only runs while on screen. Reduced motion, no WebGL2, or a lost GPU context: the printed
 * name (the same type, in the same place) and the email link are all there is.
 */
export function InkName({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const dropsRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef(0);
  const [running, setRunning] = useState(false);
  const [pick, setPick] = useState(0);
  const email = site.links.find((l) => l.label === "Email");

  useEffect(() => {
    const el = ref.current!;
    const canvas = canvasRef.current!;
    const word = wordRef.current!;
    const cta = ctaRef.current;
    const dropLayer = dropsRef.current!;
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
      ink = createInk(canvas, { bg: BG, name: CREAM });
    } catch {
      ink = null;
    }
    if (!ink) return; // the printed name stays

    // The colour of the next pour: the picked ink's shades in turn, a ribbon of each (switching
    // on every stroke would blend them into grey).
    let turn = 0;
    const colour = (): RGB => {
      const p = POURS[pickRef.current];
      return p[Math.floor(turn++ / 18) % p.length];
    };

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
    const uv = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      return { x: (cx - r.left) / r.width, y: (cy - r.top) / r.height };
    };
    const onMove = (e: PointerEvent) => {
      const p = uv(e.clientX, e.clientY);
      if (last) ink!.stir(p.x, p.y, p.x - last.x, p.y - last.y, e.pointerType === "mouse" ? 1 : 1.3, colour());
      last = p;
      idleSince = performance.now();
      // The button leans toward a cursor that comes near it.
      if (cta && e.pointerType === "mouse") {
        const b = cta.getBoundingClientRect();
        const dx = e.clientX - (b.left + b.width / 2);
        const dy = e.clientY - (b.top + b.height / 2);
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 180);
        cta.style.translate = near ? `${(dx * near * 0.22).toFixed(1)}px ${(dy * near * 0.22).toFixed(1)}px` : "";
      }
    };
    const onLeave = () => {
      last = null;
      if (cta) cta.style.translate = "";
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      const p = uv(e.clientX, e.clientY);
      ink!.splash(p.x, p.y, e.pointerType === "mouse" ? 1 : 0.8, colour());
      last = p;
      idleSince = performance.now();
    };
    // Reaching the button (by mouse or keyboard) throws a splash round it.
    let lastCta = 0;
    const ctaSplash = () => {
      if (!cta || performance.now() - lastCta < 900) return;
      lastCta = performance.now();
      const b = cta.getBoundingClientRect();
      const p = uv(b.left + b.width / 2, b.top + b.height / 2);
      ink!.splash(p.x, p.y, 1.2, colour());
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointercancel", onLeave);
    el.addEventListener("pointerdown", onDown);
    cta?.addEventListener("pointerenter", ctaSplash);
    cta?.addEventListener("focus", ctaSplash);

    // Drops: every few seconds one falls from the top and bursts into the name.
    let dropTimer = 0;
    const drop = () => {
      const x = 0.12 + Math.random() * 0.76;
      const y = 0.36 + Math.random() * 0.28;
      const c = colour();
      const d = document.createElement("span");
      d.className = "ink-drop";
      d.style.left = `${(x * 100).toFixed(2)}%`;
      d.style.setProperty("--to", `${(y * el.clientHeight).toFixed(0)}px`);
      d.style.background = `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;
      d.addEventListener("animationend", () => {
        d.remove();
        ink?.splash(x, y, 0.75, c);
      });
      dropLayer.appendChild(d);
    };
    const scheduleDrop = () => {
      dropTimer = window.setTimeout(() => {
        drop();
        scheduleDrop();
      }, 2600 + Math.random() * 2200);
    };

    // The loop: only while the panel is near the screen.
    let raf = 0;
    let prev = 0;
    let ghost: { x: number; y: number } | null = null;
    let arrived = false;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(1 / 30, prev ? (t - prev) / 1000 : 1 / 60);
      prev = t;
      // Left alone, a slow current wanders across the name (it moves the water, pours nothing).
      if (performance.now() - idleSince > 1600) {
        const s = t / 1000;
        const g = { x: 0.5 + 0.4 * Math.sin(s * 0.33), y: 0.52 + 0.2 * Math.sin(s * 0.61 + 1.3) };
        if (ghost) ink!.stir(g.x, g.y, g.x - ghost.x, g.y - ghost.y, 0.2, null);
        ghost = g;
      } else ghost = null;
      ink!.frame(dt);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      prev = 0;
      window.clearTimeout(dropTimer);
      dropLayer.replaceChildren();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        stop();
        if (!entry.isIntersecting) return;
        raf = requestAnimationFrame(loop);
        scheduleDrop();
        setRunning(true);
        if (!arrived && entry.intersectionRatio > 0.35) {
          // It lands: three splashes across the name, left to right.
          arrived = true;
          [0.24, 0.5, 0.76].forEach((x, i) => window.setTimeout(() => ink?.splash(x, 0.5 + (i % 2 ? -0.08 : 0.06), 1.1, colour()), 120 + i * 170));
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
      stop();
      setRunning(false);
    };
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      io.disconnect();
      ro.disconnect();
      stop();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointercancel", onLeave);
      el.removeEventListener("pointerdown", onDown);
      cta?.removeEventListener("pointerenter", ctaSplash);
      cta?.removeEventListener("focus", ctaSplash);
      canvas.removeEventListener("webglcontextlost", lost);
      ink?.dispose();
      ink = null;
    };
  }, []);

  const choose = (i: number) => {
    pickRef.current = i;
    setPick(i);
  };

  return (
    <div ref={ref} className="ink-panel relative h-[clamp(340px,42vw,700px)] select-none overflow-hidden bg-pop" data-running={running || undefined}>
      {/* The printed name: what shows before the ink runs, and instead of it. */}
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center pb-20 sm:pb-0">
        <span ref={wordRef} className="ink-word t-name inline-block whitespace-nowrap uppercase leading-[1] text-cream">
          {name}
        </span>
      </div>
      <canvas ref={canvasRef} aria-hidden="true" className="ink-canvas absolute inset-0 h-full w-full" />
      <div ref={dropsRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-x-4 px-[var(--gutter)] pb-5">
        <div className="ink-tools flex flex-col gap-2.5">
          <div role="group" aria-label="Pick your ink" className="flex items-center gap-2">
            {INKS.map((k, i) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={pick === i}
                aria-label={`Ink: ${k.label}`}
                title={k.label}
                onClick={() => choose(i)}
                className="ink-swatch grid size-8 place-items-center rounded-full border-2 border-ink"
                style={{ background: k.swatch.length > 1 ? `linear-gradient(135deg, ${k.swatch[0]} 50%, ${k.swatch[1]} 50%)` : k.swatch[0] }}
              />
            ))}
          </div>
          <p className="t-label pointer-events-none max-w-[12rem] text-ink/80 sm:max-w-none">
            <span className="ink-hint-fine">Move to stir the ink. Click to splash.</span>
            <span className="ink-hint-touch">Drag sideways to stir. Tap to splash.</span>
          </p>
        </div>
        {email?.href && (
          <a ref={ctaRef} href={email.href} className="ink-cta pill-ink t-label whitespace-nowrap">
            Say hello
            <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </div>
  );
}
