"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { RayaChat } from "./AskRaya";

/**
 * FOOTER FINALE: THE MAIN CHARACTER (rebuilt 9 Dec 2026 to match the owner's reference reel,
 * aswinpanengal's "The footer is the main character now").
 * A cream band at the very bottom of the page: his name enormous and pale, a crowd of hand-drawn
 * people, and him, head to toe, drawn in ink from his own photograph (his request).
 *   - When the band comes into view the crowd stands packed around him, then parts wide and he
 *     is alone in a clearing (as the reel's crowd does), a soft ink aura rising behind him.
 *   - He holds the middle, still and sure (the owner's call: a main character doesn't chase the
 *     cursor). The crowd is what moves: anyone near the cursor steps aside a little, or hops.
 *   - Click him (or "Ask RAYA") and his assistant's chat slides in from the right while the scene
 *     dims, as the reel's AI panel does.
 *   - His lines boil (three drawn takes at 8 fps) and he breathes; the crowd breathes; pointing at
 *     someone makes them hop.
 *   - Behind him, a curved wall of his own project screens (ink-and-cream duotones, from the
 *     owner's reel of a lone figure inside a curved gallery wall) turns slowly; the cursor tilts it.
 * The crowd is Open Peeps by Pablo Stanley (CC0), in graphite tones. Reduced motion: he stands in
 * the middle, the crowd already parted, nothing walks; the chat still opens.
 */

type Peep = { src: string; x: number; row: 0 | 1; h: number; flip: boolean; d: number };

// Two rows spread evenly across the band (no gap: the gap is made by him).
const PEEPS: Peep[] = (() => {
  const out: Peep[] = [];
  for (let i = 0; i < 12; i++) out.push({ src: `/footer/peeps/p${String(i * 2 + 1).padStart(2, "0")}.svg`, x: 3 + i * 8.5, row: 0, h: 40, flip: i % 3 === 1, d: (i * 0.37) % 1.6 });
  for (let i = 0; i < 12; i++) out.push({ src: `/footer/peeps/p${String(i * 2 + 2).padStart(2, "0")}.svg`, x: -1 + i * 9.2, row: 1, h: 46, flip: i % 4 === 2, d: (i * 0.53 + 0.4) % 1.6 });
  return out;
})();

// The wall: 28 columns round a cylinder, 3 rows, his 9 project screens spread so neighbours differ.
const WALL_COLS = 28;
const WALL = Array.from({ length: WALL_COLS * 3 }, (_, k) => ({ col: k % WALL_COLS, row: Math.floor(k / WALL_COLS), img: ((k % WALL_COLS) * 4 + Math.floor(k / WALL_COLS) * 3) % 9 }));

export function CrowdScene({ name, time }: { name: string; time: string | null }) {
  const band = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = band.current!;
    const people = Array.from(el.querySelectorAll<HTMLElement>("[data-peep]")).map((n) => ({ n, x: Number(n.dataset.x), row: Number(n.dataset.row), off: 0 }));
    const reduced = prefersReducedMotion();

    // How far the crowd has parted around him (he holds the middle), and where the cursor is.
    const s = { x: 50, part: reduced ? 1 : 0, partTo: reduced ? 1 : 0, cx: -100, cursor: 0, inside: false };
    const aura = el.querySelector<HTMLElement>(".crowd-aura");
    const ring = el.querySelector<HTMLElement>(".crowd-wall-ring");
    let tilt = 0;
    let raf = 0;
    let last = 0;

    const draw = (dt: number, snap = false) => {
      // The parting eases in when he arrives on screen; his aura rises with it.
      s.part += (s.partTo - s.part) * Math.min(1, dt * 2.4);
      s.cursor += ((s.inside ? 1 : 0) - s.cursor) * Math.min(1, dt * 5);
      if (aura) aura.style.opacity = s.part.toFixed(3);
      // The wall leans a few degrees toward the cursor.
      const tiltTo = s.cursor * (s.cx - 50) * -0.14;
      tilt += (tiltTo - tilt) * Math.min(1, dt * 3);
      if (ring) ring.style.rotate = `y ${tilt.toFixed(3)}deg`;
      let moving = Math.abs(s.partTo - s.part) > 0.002 || Math.abs((s.inside ? 1 : 0) - s.cursor) > 0.01 || Math.abs(tiltTo - tilt) > 0.02;
      for (const p of people) {
        // Make way for him (the front row wider: they're nearer)...
        const d = p.x - s.x;
        const R = p.row ? 19 : 15;
        let push = Math.max(0, R - Math.abs(d)) * (Math.sign(d) || 1) * 1.05 * s.part;
        // ...and a little for the cursor, never back into his clearing.
        const dc = p.x + push - s.cx;
        const away = Math.max(0, 7 - Math.abs(dc)) * (Math.sign(dc) || 1) * 0.8 * s.cursor;
        if (Math.sign(away) === Math.sign(d) || Math.abs(d) > R) push += away;
        const next = snap ? push : p.off + (push - p.off) * Math.min(1, dt * 7);
        if (Math.abs(next - p.off) > 0.01) moving = true;
        p.off = next;
        p.n.style.translate = `${p.off.toFixed(2)}cqw 0`;
      }
      return moving;
    };
    const frame = (t: number) => {
      raf = 0;
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 1 / 60);
      last = t;
      if (draw(dt) || s.inside) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => {
      if (!raf && !reduced) raf = requestAnimationFrame(frame);
    };
    draw(0, reduced); // reduced motion: straight to the parted crowd

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      s.cx = ((e.clientX - r.left) / r.width) * 100;
      s.inside = true;
      wake();
    };
    const onLeave = () => {
      s.inside = false;
      wake();
    };
    // Hops for anyone you point at.
    const lastHop = new WeakMap<Element, number>();
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const n = (e.target as Element).closest("[data-hop]");
      if (!n) return;
      const now = performance.now();
      if (now - (lastHop.get(n) ?? -1e9) < 800) return;
      lastHop.set(n, now);
      (n as HTMLElement).animate([{ transform: "translateY(0)" }, { transform: "translateY(-10%)", offset: 0.42 }, { transform: "translateY(0) scaleY(.97)", offset: 0.82 }, { transform: "translateY(0)" }], { duration: 560, easing: "cubic-bezier(.33,.7,.45,1)" });
    };
    if (!reduced) {
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      el.addEventListener("pointerover", onOver);
    }
    // When the band is well in view, the crowd parts (once); breathing runs only on screen.
    let partTimer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        el.toggleAttribute("data-live", e.isIntersecting);
        if (e.intersectionRatio >= 0.55 && s.partTo < 1 && !partTimer) {
          partTimer = window.setTimeout(() => {
            s.partTo = 1;
            wake();
          }, 350);
        }
      },
      { threshold: [0, 0.55] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(partTimer);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerover", onOver);
    };
  }, []);

  // Escape closes the chat.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div ref={band} data-open={open || undefined} className="crowd-band relative mt-[5svh] h-[clamp(360px,44vw,680px)] select-none overflow-hidden bg-cream">
      {/* The wall of his work, curving round behind everyone */}
      <div aria-hidden="true" className="crowd-wall pointer-events-none absolute inset-0">
        <div className="crowd-wall-ring">
          {WALL.map((t, k) => (
            <Image key={k} src={`/footer/wall/w${t.img}.webp`} alt="" width={480} height={300} unoptimized draggable={false} className="crowd-tile" style={{ ["--a" as string]: `${(t.col * 360) / WALL_COLS}deg`, ["--r" as string]: t.row - 1 }} />
          ))}
        </div>
      </div>

      {/* His name, enormous and pale, behind everyone */}
      <p aria-hidden="true" className="crowd-name t-name pointer-events-none absolute inset-x-0 top-[3%] text-center">
        {name}
      </p>
      <p className="t-label pointer-events-none absolute right-3 top-2 z-[4] text-[0.58rem] text-ink/45">Illustrations: Open Peeps by Pablo Stanley (CC0)</p>
      <button type="button" onClick={() => setOpen(true)} className="crowd-ask t-label absolute left-[var(--gutter)] top-4 z-[5] inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3.5 py-2 text-ink">
        <span aria-hidden="true" className="size-2 rounded-full bg-pop" /> Ask RAYA about me
      </button>

      {PEEPS.filter((p) => p.row === 0).map((p, i) => (
        <Person key={`b${i}`} p={p} />
      ))}

      {/* His aura: soft ink rising behind him as the crowd steps aside. */}
      <span aria-hidden="true" className="crowd-aura pointer-events-none absolute bottom-0 left-1/2 z-[1] h-full w-[78cqh] -translate-x-1/2" />

      {/* Him: head to toe, in ink, holding the middle. Click him to open RAYA. */}
      <button type="button" onClick={() => setOpen(true)} aria-label="Suchindra, drawn in ink. Click to ask his assistant, RAYA, about him." className="crowd-hero absolute bottom-[3%] left-1/2 z-[2] h-[80%]">
        <span className="crowd-hero-body relative block h-full">
          {[0, 1, 2].map((t) => (
            <Image key={t} src={`/footer/hero/take${t}.webp`} alt="" width={359} height={1200} unoptimized draggable={false} className={`crowd-take h-full w-auto ${t ? "absolute inset-0" : ""}`} style={{ ["--t" as string]: t }} />
          ))}
        </span>
        <span aria-hidden="true" className="crowd-tag t-label absolute bottom-[101%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-[0.65rem] text-cream">
          Talk to me ↗
        </span>
      </button>

      {PEEPS.filter((p) => p.row === 1).map((p, i) => (
        <Person key={`f${i}`} p={p} />
      ))}

      {/* The scene dims and RAYA's chat slides in, as the reel's assistant panel does. */}
      <div aria-hidden="true" onClick={() => setOpen(false)} className="crowd-dim absolute inset-0 z-[6]" />
      <div className="crowd-panel absolute bottom-4 right-4 top-4 z-[7] w-[min(24rem,calc(100%-2rem))]">{open && <RayaChat time={time} onClose={() => setOpen(false)} />}</div>
    </div>
  );
}

function Person({ p }: { p: Peep }) {
  const w = p.h * (940 / 1130); // each bust keeps its drawing's proportions (sized by the band's height)
  return (
    <div
      data-peep
      data-x={p.x}
      data-row={p.row}
      data-far={Math.abs(p.x - 50) > 32 || undefined}
      className={`crowd-peep absolute ${p.row === 0 ? "z-[1]" : "z-[3]"}`}
      style={{ left: `${p.x}%`, bottom: p.row === 0 ? "24%" : "-6%", height: `${p.h}cqh`, width: `${w.toFixed(2)}cqh`, marginLeft: `${(-w / 2).toFixed(2)}cqh` }}
    >
      <div data-hop className="crowd-breathe h-full w-full" style={{ ["--d" as string]: `${-p.d}s` }}>
        <Image src={p.src} alt="" fill sizes="240px" unoptimized draggable={false} className={`object-contain object-bottom ${p.flip ? "-scale-x-100" : ""}`} />
      </div>
    </div>
  );
}
