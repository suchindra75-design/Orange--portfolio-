"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/hooks";

/**
 * FOOTER FINALE: THE MAIN CHARACTER.
 * A cream band at the very bottom of the page: his name set enormous and pale, a crowd of
 * hand-drawn people in two rows, and in the middle him, head to toe, drawn in ink from his own
 * photograph (his request, 9 Dec 2026; tools/peeps/ink2.mjs): the main character.
 *   - As the band scrolls in, the crowd starts gathered over him and parts to reveal him; his
 *     shade, a soft ink aura, rises behind him as they step aside.
 *   - He is alive: three hand-drawn takes flick at 8 fps (the "line boil" of drawn animation), he
 *     breathes, and he leans a little toward the cursor.
 *   - Everyone in the crowd breathes; point at someone and they hop.
 *   - Click him: he says a line, and a cheer ripples out through the crowd.
 * The crowd is Open Peeps by Pablo Stanley (CC0), in graphite tones so he is the one figure in ink.
 * Reduced motion: the crowd stands parted and still, one take; clicks still talk.
 */

type Peep = { src: string; x: number; row: 0 | 1; h: number; flip: boolean; d: number };

// Two rows, a clearing in the middle; positions in % of the band's width (centre of each person).
const PEEPS: Peep[] = (() => {
  const out: Peep[] = [];
  const back = [4, 12, 20, 28, 35, 42, 58, 65, 72, 80, 88, 96];
  const front = [0, 8.5, 17, 25, 32.5, 40, 60, 67.5, 75, 83, 91.5, 100];
  back.forEach((x, i) => out.push({ src: `/footer/peeps/p${String(i * 2 + 1).padStart(2, "0")}.svg`, x, row: 0, h: 33, flip: i % 3 === 1, d: (i * 0.37) % 1.6 }));
  front.forEach((x, i) => out.push({ src: `/footer/peeps/p${String(i * 2 + 2).padStart(2, "0")}.svg`, x, row: 1, h: 37, flip: i % 4 === 2, d: (i * 0.53 + 0.4) % 1.6 }));
  return out;
})();

const LINES = ["See you around.", "Seven builds in. The next one is yours.", "Got an idea? My inbox is open.", "RAYA can tell you more, just up there ↑", "Main character energy."];

export function CrowdScene({ name }: { name: string }) {
  const band = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<string | null>(null);
  const turn = useRef(0);
  const timer = useRef(0);

  // The parting: scroll-scrubbed from gathered (people slid toward him) to open.
  useGSAP(
    () => {
      const el = band.current!;
      const people = Array.from(el.querySelectorAll<HTMLElement>("[data-peep]"));
      const hero = el.querySelector<HTMLElement>(".crowd-hero-body");
      const light = el.querySelector<HTMLElement>(".crowd-light");
      const place = (p: number) => {
        if (light) light.style.opacity = String(p);
        if (hero) hero.style.translate = `0 ${((1 - p) * 4).toFixed(2)}%`;
        for (const n of people) {
          const x = Number(n.dataset.x);
          const pull = Math.max(0, 1 - Math.abs(x - 50) / 46); // the nearer the middle, the further they slide in
          const dx = (50 - x) * pull * 0.95 * (1 - p);
          n.style.translate = `${dx.toFixed(2)}cqw 0`;
        }
      };
      if (prefersReducedMotion()) {
        place(1);
        return;
      }
      place(0);
      const st = { p: 0 };
      gsap.to(st, { p: 1, ease: "none", onUpdate: () => place(st.p), scrollTrigger: { trigger: el, start: "center bottom", end: "bottom bottom", scrub: 0.6 } });
    },
    { scope: band },
  );

  useEffect(() => {
    const el = band.current!;
    const reduced = prefersReducedMotion();
    // Breathing only while on screen.
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-live", e.isIntersecting));
    io.observe(el);
    if (reduced) return () => io.disconnect();
    const last = new WeakMap<Element, number>();
    const hop = (n: Element, delay = 0, lift = 10) => {
      const now = performance.now();
      if (now + delay - (last.get(n) ?? -1e9) < 800) return;
      last.set(n, now + delay);
      (n as HTMLElement).animate(
        [{ transform: "translateY(0)" }, { transform: `translateY(-${lift}%)`, offset: 0.42 }, { transform: "translateY(0) scaleY(.97)", offset: 0.82 }, { transform: "translateY(0)" }],
        { duration: 560, delay, easing: "cubic-bezier(.33,.7,.45,1)" },
      );
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const n = (e.target as Element).closest("[data-hop]");
      if (n) hop(n);
    };
    el.addEventListener("pointerover", onOver);
    // He leans a little toward the cursor (from his feet).
    const body = el.querySelector<HTMLElement>(".crowd-hero-body");
    const onMove = (e: PointerEvent) => {
      if (!body || e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const t = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      body.style.setProperty("--lean", `${(t * 1.6).toFixed(2)}deg`);
    };
    const onLeave = () => body?.style.setProperty("--lean", "0deg");
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    // The cheer: everyone hops, nearest to him first.
    (el as HTMLElement & { cheer?: () => void }).cheer = () => {
      const c = el.getBoundingClientRect().left + el.clientWidth / 2;
      el.querySelectorAll("[data-hop]").forEach((n) => {
        const r = n.getBoundingClientRect();
        hop(n, Math.abs(r.left + r.width / 2 - c) * 0.7 + Math.random() * 80, 14);
      });
    };
    return () => {
      io.disconnect();
      el.removeEventListener("pointerover", onOver);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const speak = () => {
    setLine(LINES[turn.current++ % LINES.length]);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLine(null), 3600);
    (band.current as (HTMLDivElement & { cheer?: () => void }) | null)?.cheer?.();
  };

  return (
    <div ref={band} className="crowd-band relative mt-[5svh] h-[clamp(320px,42vw,660px)] select-none overflow-hidden bg-cream">
      {/* His name, enormous and pale, behind everyone */}
      <p aria-hidden="true" className="crowd-name t-name pointer-events-none absolute inset-x-0 top-[4%] text-center">
        {name}
      </p>

      {PEEPS.filter((p) => p.row === 0).map((p, i) => (
        <Person key={`b${i}`} p={p} />
      ))}

      {/* His shade: a soft ink aura that rises behind him as the crowd steps aside. */}
      <span aria-hidden="true" className="crowd-light pointer-events-none absolute bottom-0 left-1/2 z-[1] h-full w-[70cqh] -translate-x-1/2" />

      {/* The main character: him, head to toe, drawn in ink. Three takes boil like drawn animation. */}
      <button type="button" onClick={speak} aria-label="Suchindra, drawn in ink. Click to hear him say something." className="crowd-hero absolute bottom-[1%] left-1/2 z-[2] h-[96%] -translate-x-1/2">
        <span className="crowd-hero-body relative block h-full">
          {[0, 1, 2].map((t) => (
            <Image key={t} src={`/footer/hero/take${t}.webp`} alt="" width={355} height={1200} unoptimized draggable={false} className={`crowd-take h-full w-auto ${t ? "absolute inset-0" : ""}`} style={{ ["--t" as string]: t }} />
          ))}
        </span>
        <span aria-live="polite" className={`crowd-bubble t-label absolute bottom-[84%] left-[74%] w-max max-w-[15rem] rounded-2xl rounded-bl-sm border-2 border-ink bg-white px-3.5 py-2 text-left normal-case tracking-normal text-ink ${line ? "is-on" : ""}`}>
          {line ?? ""}
        </span>
      </button>

      {PEEPS.filter((p) => p.row === 1).map((p, i) => (
        <Person key={`f${i}`} p={p} />
      ))}

      <p className="t-label pointer-events-none absolute right-3 top-2 z-[4] text-[0.58rem] text-ink/45">Illustrations: Open Peeps by Pablo Stanley (CC0)</p>
    </div>
  );
}

function Person({ p }: { p: Peep }) {
  const w = p.h * (940 / 1130); // each bust keeps its drawing's proportions (sized by the band's height)
  return (
    <div
      data-peep
      data-x={p.x}
      data-far={Math.abs(p.x - 50) > 30 || undefined}
      className={`crowd-peep absolute ${p.row === 0 ? "z-[1]" : "z-[3]"}`}
      style={{ left: `${p.x}%`, bottom: p.row === 0 ? "17%" : "-3%", height: `${p.h}cqh`, width: `${w.toFixed(2)}cqh`, marginLeft: `${(-w / 2).toFixed(2)}cqh` }}
    >
      <div data-hop className="crowd-breathe h-full w-full" style={{ ["--d" as string]: `${-p.d}s` }}>
        <Image src={p.src} alt="" fill sizes="220px" unoptimized draggable={false} className={`object-contain object-bottom ${p.flip ? "-scale-x-100" : ""}`} />
      </div>
    </div>
  );
}
