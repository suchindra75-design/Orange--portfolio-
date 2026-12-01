"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { projects } from "@/content/projects";
import { ProjectLink } from "@/components/chrome/Links";

/** The tech on his projects, as round pin badges that fall in with the objects. */
const BADGES: { t: string; tone: "cream" | "ink" | "teal" | "amber" }[] = [
  { t: "Python", tone: "cream" },
  { t: "React", tone: "ink" },
  { t: "Three.js", tone: "amber" },
  { t: "ESP32", tone: "teal" },
  { t: "Gemini", tone: "cream" },
  { t: "TypeScript", tone: "ink" },
  { t: "Flutter", tone: "cream" },
  { t: "Postgres", tone: "teal" },
  { t: "Blender", tone: "amber" },
  { t: "FastAPI", tone: "cream" },
  { t: "Next.js", tone: "ink" },
  { t: "Embedded C", tone: "cream" },
];

type Body = {
  el: HTMLElement;
  kind: "obj" | "badge";
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  r: number;
  m: number;
  grab: { px: number; py: number; ox: number; oy: number; moved: number; t: number } | null;
};

const G = 2400; // px/s²
const BOUNCE = 0.34;

/**
 * THE FOOTER'S FINALE: THE TOY BOX.
 * The seven objects from the home bench (the same 3D models, as stills) and a handful of tech
 * badges rain into an orange box when it scrolls in, and pile up like real toys.
 *   - Grab anything and throw it. A quick click on an object opens its project (they are links).
 *   - A fast swipe of the cursor knocks the pile; scrolling jiggles it; now and then one hops.
 *   - The objects are weighted like wobble toys: they rock back upright. Badges roll where they land.
 *   - "Shake the box" throws everything up again.
 * The physics is a few dozen lines (circles, gravity, walls, impulses), runs only while the box
 * is on screen, and sleeps when everything is still. Reduced motion: the same toys, laid out in
 * a still row, every object still a link.
 */
export function ToyBox() {
  const box = useRef<HTMLDivElement>(null);
  const shakeRef = useRef<() => void>(() => {});
  const [live, setLive] = useState(false);

  useEffect(() => {
    const root = box.current!;
    if (prefersReducedMotion()) return;

    let W = root.clientWidth;
    let H = root.clientHeight;
    const size = (kind: Body["kind"]) => (kind === "obj" ? Math.min(108, Math.max(50, W * 0.072)) : Math.min(46, Math.max(28, W * 0.034)));
    const bodies: Body[] = Array.from(root.querySelectorAll<HTMLElement>("[data-toy]")).map((el) => {
      const kind = el.dataset.toy as Body["kind"];
      const r = size(kind);
      return { el, kind, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, r, m: r * r, grab: null };
    });
    const fit = () => {
      W = root.clientWidth;
      H = root.clientHeight;
      for (const b of bodies) {
        b.r = size(b.kind);
        b.m = b.r * b.r;
        b.el.style.width = b.el.style.height = `${(b.r * 2).toFixed(1)}px`;
      }
    };
    const paint = (b: Body) => {
      b.el.style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px, 0) rotate(${b.a.toFixed(3)}rad)`;
    };
    // The rain: everything starts above the box, in a shuffled order, and falls in.
    const order = bodies.map((_, i) => i).sort(() => Math.random() - 0.5);
    const lift = () =>
      order.forEach((bi, k) => {
        const b = bodies[bi];
        b.x = b.r + Math.random() * (W - b.r * 2);
        b.y = -b.r - 40 - k * (H * 0.16);
        b.vx = (Math.random() - 0.5) * 120;
        b.vy = 0;
        b.a = (Math.random() - 0.5) * 1.2;
        b.va = (Math.random() - 0.5) * 3;
        paint(b);
      });

    // The cursor, as a small pusher that only knocks things when it moves fast.
    const cur = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

    let raf = 0;
    let last = 0;
    let still = 0;
    const step = (dt: number) => {
      for (const b of bodies) {
        if (b.grab) {
          // Held: a stiff spring to the pointer, tilting with the swing.
          const tx = b.grab.px - b.grab.ox;
          const ty = b.grab.py - b.grab.oy;
          b.vx = (tx - b.x) / Math.max(dt, 1 / 240) * 0.5;
          b.vy = (ty - b.y) / Math.max(dt, 1 / 240) * 0.5;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.va += (Math.max(-0.6, Math.min(0.6, b.vx / 1500)) - b.a) * 0.3;
          b.a += b.va * dt;
          b.va *= 0.8;
          continue;
        }
        b.vy += G * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.a += b.va * dt;
        b.va *= 0.995;
        // Floor: bounce, roll, and (objects) rock back upright.
        if (b.y + b.r > H) {
          b.y = H - b.r;
          if (b.vy > 0) b.vy = -b.vy * BOUNCE;
          if (Math.abs(b.vy) < 40) b.vy = 0;
          b.vx *= 0.985;
          if (b.kind === "badge" && Math.abs(b.vx) > 160) b.va = b.vx / b.r;
        }
        // Objects are weighted like wobble toys: they rock back upright wherever they come to rest.
        // Badges only drift back toward readable once they're nearly still.
        const up = Math.round(b.a / (Math.PI * 2)) * Math.PI * 2;
        const slow = Math.abs(b.vx) + Math.abs(b.vy) < 160;
        if (b.kind === "obj") {
          b.va += (up - b.a) * (slow ? 34 : 8) * dt;
          b.va *= slow ? 0.92 : 0.99;
        } else if (slow) {
          b.va += (up - b.a) * 6 * dt;
          b.va *= 0.95;
        }
        if (b.x - b.r < 0) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * BOUNCE;
        }
        if (b.x + b.r > W) {
          b.x = W - b.r;
          b.vx = -Math.abs(b.vx) * BOUNCE;
        }
        // The fast cursor.
        const cs = Math.hypot(cur.vx, cur.vy);
        if (cs > 450) {
          const dx = b.x - cur.x;
          const dy = b.y - cur.y;
          const d = Math.hypot(dx, dy);
          const reach = b.r + 22;
          if (d < reach && d > 0.01) {
            const nx = dx / d;
            const ny = dy / d;
            b.x += nx * (reach - d);
            b.y += ny * (reach - d);
            const push = Math.max(0, cur.vx * nx + cur.vy * ny) * 1.1 + 120;
            b.vx += nx * push;
            b.vy += ny * push - 120;
            b.va += (cur.vx * ny - cur.vy * nx) * 0.004;
          }
        }
      }
      // Toys against toys: separate, then an impulse along the contact, a little spin from the rub.
      for (let i = 0; i < bodies.length; i++)
        for (let j = i + 1; j < bodies.length; j++) {
          const p = bodies[i];
          const q = bodies[j];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy);
          const min = p.r + q.r;
          if (d >= min || d < 0.001) continue;
          const nx = dx / d;
          const ny = dy / d;
          const over = min - d;
          const ip = p.grab ? 0 : 1 / p.m;
          const iq = q.grab ? 0 : 1 / q.m;
          const sum = ip + iq || 1;
          p.x -= nx * over * (ip / sum);
          p.y -= ny * over * (ip / sum);
          q.x += nx * over * (iq / sum);
          q.y += ny * over * (iq / sum);
          const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (rv < 0) {
            const jn = (-(1 + BOUNCE) * rv) / sum;
            p.vx -= jn * ip * nx;
            p.vy -= jn * ip * ny;
            q.vx += jn * iq * nx;
            q.vy += jn * iq * ny;
            const tv = (q.vx - p.vx) * -ny + (q.vy - p.vy) * nx;
            p.va -= tv * 0.002;
            q.va += tv * 0.002;
          }
        }
    };
    const frame = (t: number) => {
      raf = 0;
      const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
      last = t;
      step(dt / 2);
      step(dt / 2);
      cur.vx *= 0.8;
      cur.vy *= 0.8;
      let moving = false;
      for (const b of bodies) {
        paint(b);
        if (b.grab || Math.abs(b.vx) + Math.abs(b.vy) > 14 || Math.abs(b.va) > 0.05 || b.y + b.r < H - 2) moving = true;
      }
      still = moving ? 0 : still + 1;
      if (still < 40) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => {
      still = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    };

    // Hands: grab and throw; a click that didn't move opens the object's project.
    let grabbed: Body | null = null;
    let dragged = false;
    const local = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
      if (!rained) return;
      const el = (e.target as Element).closest<HTMLElement>("[data-toy]");
      const b = el && bodies.find((x) => x.el === el);
      if (!b || e.button !== 0) return;
      const p = local(e);
      b.grab = { px: p.x, py: p.y, ox: p.x - b.x, oy: p.y - b.y, moved: 0, t: performance.now() };
      grabbed = b;
      dragged = false;
      b.el.setPointerCapture?.(e.pointerId);
      b.el.classList.add("is-held");
      wake();
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      const now = performance.now();
      const dt = Math.max(0.008, (now - cur.t) / 1000);
      if (e.pointerType === "mouse") {
        cur.vx = (p.x - cur.x) / dt;
        cur.vy = (p.y - cur.y) / dt;
      }
      cur.x = p.x;
      cur.y = p.y;
      cur.t = now;
      if (grabbed?.grab) {
        grabbed.grab.moved += Math.hypot(p.x - grabbed.grab.px, p.y - grabbed.grab.py);
        grabbed.grab.px = p.x;
        grabbed.grab.py = p.y;
        if (grabbed.grab.moved > 6) dragged = true;
      }
      if (Math.hypot(cur.vx, cur.vy) > 450 || grabbed) wake();
    };
    const onUp = () => {
      if (!grabbed) return;
      const b = grabbed;
      b.grab = null;
      b.el.classList.remove("is-held");
      b.vx = Math.max(-2400, Math.min(2400, b.vx));
      b.vy = Math.max(-2400, Math.min(2400, b.vy));
      if (!dragged && b.kind === "badge") {
        b.vy = -900;
        b.va = (Math.random() - 0.5) * 8;
      }
      grabbed = null;
      wake();
    };
    // A drag is not a click: swallow the click that ends a throw.
    const onClick = (e: MouseEvent) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    };
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("click", onClick, true);
    root.addEventListener("dragstart", (e) => e.preventDefault());

    // Scroll jiggles the pile; now and then one toy hops on its own.
    let lastY = window.scrollY;
    const onScroll = () => {
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      if (Math.abs(dy) < 4) return;
      for (const b of bodies) if (!b.grab && b.y + b.r > H - 6) b.vy -= Math.min(620, Math.abs(dy) * 9) * (0.6 + Math.random() * 0.5);
      wake();
    };
    let hopTimer = 0;
    const hop = () => {
      hopTimer = window.setTimeout(() => {
        const b = bodies[Math.floor(Math.random() * bodies.length)];
        if (!b.grab) {
          b.vy = -(700 + Math.random() * 450);
          b.vx += (Math.random() - 0.5) * 300;
          b.va += (Math.random() - 0.5) * 6;
          wake();
        }
        hop();
      }, 4200 + Math.random() * 3800);
    };
    shakeRef.current = () => {
      for (const b of bodies) {
        b.vy = -(900 + Math.random() * 900);
        b.vx += (Math.random() - 0.5) * 900;
        b.va += (Math.random() - 0.5) * 10;
      }
      wake();
    };

    // It rains in the first time the box is well in view; it only runs while on screen.
    let rained = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(hopTimer);
        window.removeEventListener("scroll", onScroll);
        if (!entry.isIntersecting) return;
        setLive(true);
        lastY = window.scrollY;
        window.addEventListener("scroll", onScroll, { passive: true });
        hop();
        if (!rained && entry.intersectionRatio >= 0.3) {
          // Until now the toys stood in their still row; from here the physics owns them.
          rained = true;
          fit();
          root.toggleAttribute("data-physics", true);
          lift();
        }
        if (rained) wake();
      },
      { threshold: [0, 0.3] },
    );
    io.observe(root);
    const ro = new ResizeObserver(() => {
      if (!rained) return;
      fit();
      for (const b of bodies) {
        b.x = Math.min(Math.max(b.x, b.r), W - b.r);
        b.y = Math.min(b.y, H - b.r);
        paint(b);
      }
      wake();
    });
    ro.observe(root);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(hopTimer);
      window.removeEventListener("scroll", onScroll);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("click", onClick, true);
      root.toggleAttribute("data-physics", false);
    };
  }, []);

  return (
    <div className="toybox relative overflow-hidden bg-pop">
      <div className="pointer-events-none relative z-0 px-[var(--gutter)] pt-[clamp(2.5rem,6svh,4rem)]">
        <p className="t-name max-w-[12ch] text-[clamp(2.8rem,9vw,8.5rem)] leading-[0.86] tracking-[-0.05em] text-cream">Let’s build the next one.</p>
      </div>
      <div className="relative z-[1] mt-4 flex flex-wrap items-center justify-between gap-3 px-[var(--gutter)]">
        <p className="toybox-hint t-label text-ink/80">
          <span className="toybox-hint-fine">Throw them around. Click an object to open it.</span>
          <span className="toybox-hint-touch">Drag to throw. Tap an object to open it.</span>
        </p>
        <button type="button" onClick={() => shakeRef.current()} className="toybox-shake pill-ink t-label whitespace-nowrap" data-live={live || undefined}>
          Shake the box
        </button>
      </div>

      <div ref={box} className="toybox-floor relative z-[1] mt-2 h-[clamp(300px,34vw,520px)] touch-pan-y">
        {projects.map((p, i) => (
          <ProjectLink key={p.slug} href={`/projects/${p.slug}`} data-toy="obj" aria-label={p.title} data-name={p.title} className="toy toy--obj" style={{ ["--i" as string]: i }}>
            <span className="toy-img">
              <Image src={`/bench/${p.slug}.webp`} alt="" fill sizes="220px" draggable={false} className="object-contain" />
            </span>
          </ProjectLink>
        ))}
        {BADGES.map((b, i) => (
          <span key={b.t} data-toy="badge" aria-hidden="true" className={`toy toy--badge toy--${b.tone}`} style={{ ["--i" as string]: i }}>
            <span>{b.t}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
