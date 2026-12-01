"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";

/**
 * THE STICKER SHEET (the footer, every page). Everything in the footer is a die-cut sticker on an
 * orange sheet. With a mouse or pen you can peel one off: it lifts, follows the pointer, and when
 * you let go it's thrown, falls, bounces and piles up at the bottom of the sheet, leaving a dashed
 * die-cut hole where it was. "Put them back" resets the sheet.
 *
 * Every sticker is still an ordinary link or button: a click that didn't drag opens it, the
 * keyboard never touches the physics, and phones and reduced motion get the same sheet, still.
 * The physics is a few dozen lines (no library): gravity, a floor and walls, a bounce, friction,
 * box separation between loose stickers, and sleep when everything is at rest.
 */

type Body = {
  el: HTMLElement;
  slot: HTMLElement;
  x: number; // offset from the slot, px
  y: number;
  a: number; // rotation, rad
  vx: number;
  vy: number;
  va: number;
  w: number;
  h: number;
  ox: number; // the slot's top-left inside the sheet
  oy: number;
  free: boolean;
  drag: { px: number; py: number; gx: number; gy: number; t: number } | null;
  still: number; // frames at rest
};

const G = 2600; // gravity, px/s²
const BOUNCE = 0.32;
const FRICTION = 0.86;
const DRAG_PX = 6; // movement that turns a click into a peel

export function StickerSheet({ children, className = "" }: { children: ReactNode; className?: string }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [peeled, setPeeled] = useState(false);
  const bodies = useRef<Body[]>([]);
  const raf = useRef(0);
  const zTop = useRef(10);

  const resetAll = useCallback(() => {
    for (const b of bodies.current) {
      b.free = false;
      b.drag = null;
      gsap.to(b, {
        x: 0,
        y: 0,
        a: 0,
        duration: 0.7,
        ease: "back.out(1.4)",
        onUpdate: () => paint(b),
        onComplete: () => {
          b.el.classList.remove("is-loose");
          b.slot.classList.remove("is-peeled");
          b.el.style.zIndex = "";
        },
      });
    }
    setPeeled(false);
  }, []);

  useEffect(() => {
    const root = sheet.current;
    if (!root) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return; // the same sheet, still

    const measure = () => {
      const r = root.getBoundingClientRect();
      for (const b of bodies.current) {
        const s = b.slot.getBoundingClientRect();
        b.ox = s.left - r.left;
        b.oy = s.top - r.top;
        b.w = s.width;
        b.h = s.height;
      }
    };
    bodies.current = Array.from(root.querySelectorAll<HTMLElement>("[data-peel]")).map((el) => ({
      el,
      slot: el.parentElement as HTMLElement,
      x: 0,
      y: 0,
      a: 0,
      vx: 0,
      vy: 0,
      va: 0,
      w: 0,
      h: 0,
      ox: 0,
      oy: 0,
      free: false,
      drag: null,
      still: 0,
    }));
    measure();

    let last = 0;
    const tick = (t: number) => {
      raf.current = 0;
      const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
      last = t;
      const W = root.clientWidth;
      const H = root.clientHeight;
      let awake = false;
      for (const b of bodies.current) {
        if (b.drag) {
          // Follow the pointer on a tight spring, tilting with the swing.
          const tx = b.drag.gx;
          const ty = b.drag.gy;
          const nx = b.x + (tx - b.x) * 0.45;
          const ny = b.y + (ty - b.y) * 0.45;
          b.vx = (nx - b.x) / dt;
          b.vy = (ny - b.y) / dt;
          b.x = nx;
          b.y = ny;
          b.a += (Math.max(-0.5, Math.min(0.5, b.vx / 2400)) - b.a) * 0.2;
          paint(b);
          awake = true;
          continue;
        }
        if (!b.free) continue;
        b.vy += G * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.a += b.va * dt;
        b.va *= 0.985;
        // The sheet's edges: floor and walls, using the sticker's turned extent.
        const ex = (Math.abs(Math.cos(b.a)) * b.w + Math.abs(Math.sin(b.a)) * b.h) / 2;
        const ey = (Math.abs(Math.sin(b.a)) * b.w + Math.abs(Math.cos(b.a)) * b.h) / 2;
        const cx = b.ox + b.w / 2 + b.x;
        const cy = b.oy + b.h / 2 + b.y;
        if (cy + ey > H) {
          b.y -= cy + ey - H;
          b.vy = -b.vy * BOUNCE;
          b.vx *= FRICTION;
          b.va = b.va * 0.6 + b.vx * 0.0008;
          // Settle upright (text the right way up): ease the turn back toward level.
          const level = Math.round(b.a / (Math.PI * 2)) * Math.PI * 2;
          b.a += (level - b.a) * 0.12;
          b.va *= 0.5;
        }
        if (cx - ex < 0) {
          b.x += ex - cx;
          b.vx = Math.abs(b.vx) * BOUNCE;
        }
        if (cx + ex > W) {
          b.x -= cx + ex - W;
          b.vx = -Math.abs(b.vx) * BOUNCE;
        }
        const slow = Math.abs(b.vx) + Math.abs(b.vy) < 18 && Math.abs(b.va) < 0.05;
        b.still = slow ? b.still + 1 : 0;
        if (b.still < 20) awake = true;
        else {
          b.vx = b.vy = b.va = 0;
        }
      }
      // Loose stickers push each other apart (boxes, ignoring the turn), so they pile up.
      const loose = bodies.current.filter((b) => b.free && !b.drag);
      for (let i = 0; i < loose.length; i++)
        for (let j = i + 1; j < loose.length; j++) {
          const p = loose[i];
          const q = loose[j];
          const dx = q.ox + q.w / 2 + q.x - (p.ox + p.w / 2 + p.x);
          const dy = q.oy + q.h / 2 + q.y - (p.oy + p.h / 2 + p.y);
          const px = (p.w + q.w) / 2 - Math.abs(dx);
          const py = (p.h + q.h) / 2 - Math.abs(dy);
          if (px <= 0 || py <= 0) continue;
          if (py < px) {
            const s = Math.sign(dy) || 1;
            p.y -= (py / 2) * s;
            q.y += (py / 2) * s;
            const v = (p.vy + q.vy) / 2;
            p.vy = q.vy = v * 0.5;
          } else {
            const s = Math.sign(dx) || 1;
            p.x -= (px / 2) * s;
            q.x += (px / 2) * s;
            const v = (p.vx + q.vx) / 2;
            p.vx = q.vx = v * 0.5;
          }
          p.still = q.still = Math.min(p.still, q.still);
        }
      for (const b of loose) paint(b);
      if (awake) raf.current = requestAnimationFrame(tick);
      else last = 0;
    };
    const wake = () => {
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    };

    const offs = bodies.current.map((b) => {
      let start: { x: number; y: number } | null = null;
      let peeledThis = false;
      const down = (e: PointerEvent) => {
        if (e.button !== 0 || e.pointerType === "touch") return;
        start = { x: e.clientX, y: e.clientY };
        peeledThis = false;
      };
      const move = (e: PointerEvent) => {
        if (!start) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (!b.drag) {
          if (Math.hypot(dx, dy) < DRAG_PX) return;
          // Peel: it lifts off the sheet and follows the pointer from where it was grabbed.
          measure();
          peeledThis = true;
          b.free = true;
          b.still = 0;
          b.drag = { px: e.clientX, py: e.clientY, gx: b.x, gy: b.y, t: performance.now() };
          b.el.classList.add("is-loose", "is-lifted");
          b.slot.classList.add("is-peeled");
          b.el.style.zIndex = String(++zTop.current);
          b.el.setPointerCapture?.(e.pointerId);
          setPeeled(true);
        }
        b.drag.gx += e.clientX - b.drag.px;
        b.drag.gy += e.clientY - b.drag.py;
        b.drag.px = e.clientX;
        b.drag.py = e.clientY;
        wake();
      };
      const up = () => {
        start = null;
        if (!b.drag) return;
        b.drag = null;
        b.el.classList.remove("is-lifted");
        // Thrown: keep the swing's speed (capped), and spin with it.
        b.vx = Math.max(-2200, Math.min(2200, b.vx));
        b.vy = Math.max(-2200, Math.min(2200, b.vy));
        b.va = Math.max(-6, Math.min(6, b.vx * 0.003));
        wake();
      };
      // A peel is not a click: swallow the click that ends a drag.
      const click = (e: MouseEvent) => {
        if (peeledThis) {
          e.preventDefault();
          e.stopPropagation();
          peeledThis = false;
        }
      };
      b.el.addEventListener("pointerdown", down);
      b.el.addEventListener("pointermove", move);
      b.el.addEventListener("pointerup", up);
      b.el.addEventListener("pointercancel", up);
      b.el.addEventListener("click", click, true);
      b.el.addEventListener("dragstart", (e) => e.preventDefault());
      return () => {
        b.el.removeEventListener("pointerdown", down);
        b.el.removeEventListener("pointermove", move);
        b.el.removeEventListener("pointerup", up);
        b.el.removeEventListener("pointercancel", up);
        b.el.removeEventListener("click", click, true);
      };
    });

    const ro = new ResizeObserver(() => {
      measure();
      wake();
    });
    ro.observe(root);
    return () => {
      offs.forEach((f) => f());
      ro.disconnect();
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, []);

  return (
    <div className={`sticker-sheet relative ${className}`}>
      <div ref={sheet} className="sticker-sheet__paper relative">
        {children}
      </div>
      <div className="mt-4 flex min-h-[2.5rem] flex-wrap items-center justify-between gap-3">
        <p className="sticker-sheet__hint t-label text-paper/70" aria-hidden="true">
          Every sticker peels off. Grab one and throw it.
        </p>
        {peeled && (
          <button type="button" onClick={resetAll} className="t-label rounded-full border-2 border-cream px-3.5 py-2 text-paper transition-colors hover:bg-cream hover:text-ink">
            Put them back
          </button>
        )}
      </div>
    </div>
  );
}

/** Writes a body's place and turn (outside React, every physics frame). */
function paint(b: Body) {
  b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.a.toFixed(4)}rad)`;
}

/** One sticker's slot on the sheet: the die-cut it leaves behind, and the sticker in it. */
export function Peel({ children, tilt = 0, className = "", style }: { children: ReactNode; tilt?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={`peel-slot ${className}`} style={{ ...style, ["--tilt" as string]: `${tilt}deg` }}>
      <div data-peel className="peel">
        {children}
      </div>
    </div>
  );
}
