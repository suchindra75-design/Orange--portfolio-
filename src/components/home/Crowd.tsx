"use client";

import { useEffect, useRef } from "react";
import { gsap, MOTION, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/hooks";
import { CX, H, makeCrowd, Patterns, PersonSvg, ROWS, W, type Person } from "./crowd/people";
import { edge, HATCH, PLINTH, SHADE, SPARKS, STATUE, wobble, type Shape } from "./crowd/statue";

const PEOPLE = makeCrowd();
const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
const pat = (k: string) => `url(#crowd-${k})`;

/* Where the statue stands: its feet (the plinth's top) in scene units. */
const SX = CX;
const SY = 660;
const BOX = { x: -165, y: -665, w: 330, h: 1010 }; // the statue's drawing, around its feet

/** Every person's box in scene units: shoulders, a tilt of a few degrees, hair above the head. */
function box(p: Person) {
  const half = 70 * p.s + 32;
  const y0 = p.hy - p.hh - 45 * p.s;
  return { half, x0: p.x - half, y0, w: half * 2, h: H + 40 - y0 };
}

/**
 * One row of walkers. Each walker loops from just off the scene's left edge to just off its
 * right (or back), on a CSS animation; its place in the loop is its delay, so the first frame,
 * the paused frame and the reduced-motion frame are all the same crowd.
 */
function Row({ index }: { index: number }) {
  const row = ROWS[index];
  const people = PEOPLE.filter((p) => p.row === index);
  const m = Math.max(...people.map((p) => box(p).w)); // the widest walker: the loop's run-off
  const loop = W + m;
  const dur = (row.secs * loop) / W;
  return (
    <div className="crowd-row" data-dir={row.dir} style={{ ["--m" as string]: `${((m / W) * 100).toFixed(3)}cqw` }}>
      {people.map((p, i) => {
        const b = box(p);
        const at = p.x / W; // where in the loop they are, 0…1
        const delay = -(row.dir > 0 ? at : 1 - at) * dur;
        return (
          <div
            key={i}
            className="crowd-walker"
            style={{
              top: pct(b.y0 / H),
              width: pct(b.w / W),
              height: pct(b.h / H),
              ["--dur" as string]: `${dur.toFixed(2)}s`,
              ["--delay" as string]: `${delay.toFixed(2)}s`,
            }}
          >
            <svg
              viewBox={`${b.x0.toFixed(1)} ${b.y0.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}`}
              overflow="visible"
              className="crowd-person"
              style={{ ["--step" as string]: `${p.step.toFixed(3)}s`, ["--step-delay" as string]: `${(-p.phase * p.step * 2).toFixed(3)}s` }}
            >
              <PersonSvg p={p} pat={pat} />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

function Draw({ shapes }: { shapes: Shape[] }) {
  const c = (v?: string) => (v === HATCH ? "url(#statue-hatch)" : (v ?? "none"));
  return shapes.map((s, i) =>
    s.k === "path" ? (
      <path key={i} d={s.d} fill={c(s.fill)} stroke={c(s.stroke)} strokeWidth={s.sw} strokeLinecap={s.butt ? "butt" : "round"} strokeLinejoin="round" opacity={s.o} />
    ) : (
      <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={c(s.fill)} stroke={c(s.stroke)} strokeWidth={s.sw} />
    ),
  );
}

/** The statue, three times by three slightly different hands (CSS flicks between them). */
const TAKES = [0, 1, 2].map((v) => {
  const statue = wobble(STATUE, v);
  return { plinth: wobble(PLINTH, v), edge: edge(statue), statue, sparks: wobble(SPARKS, v, 2.2), shade: wobble(SHADE, v, 1.6) };
});

/** The black shade behind him: behind the name too, so it boils on its own. */
function Shade() {
  return (
    <svg
      viewBox={`${BOX.x * 2} ${BOX.y} ${BOX.w * 2} ${BOX.h}`}
      className="statue-boil absolute"
      style={{ left: pct((SX + BOX.x * 2) / W), top: pct((SY + BOX.y) / H), width: pct((BOX.w * 2) / W), height: pct(BOX.h / H) }}
    >
      {TAKES.map((t, v) => (
        <g key={v} style={{ ["--boil" as string]: `${(-v * 0.15).toFixed(2)}s` }}>
          <Draw shapes={t.shade} />
        </g>
      ))}
    </svg>
  );
}

function Statue() {
  return (
    <svg
      viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`}
      className="statue-boil absolute"
      style={{ left: pct((SX + BOX.x) / W), top: pct((SY + BOX.y) / H), width: pct(BOX.w / W), height: pct(BOX.h / H) }}
    >
      <defs>
        <pattern id="statue-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#140F0B" strokeWidth="1.7" />
        </pattern>
      </defs>
      {TAKES.map((t, v) => (
        <g key={v} style={{ ["--boil" as string]: `${(-v * 0.15).toFixed(2)}s` }}>
          <Draw shapes={t.plinth} />
          <Draw shapes={t.edge} />
          <Draw shapes={t.statue} />
          <Draw shapes={t.sparks} />
        </g>
      ))}
    </svg>
  );
}

/**
 * THE FOOTER'S SCENE: THE LIVING CROWD.
 * A wide orange panorama, back to front: the name set enormous behind everything, three rows of
 * ink people walking left and right, a statue (a generic maker holding a pencil up like a torch)
 * standing head to toe on a black plinth in the middle, then the nearest row walking past its
 * base. It never stops while it is on screen: the rows walk, each person steps and sways, the
 * statue's lines boil. Scroll and the crowd hurries; point at someone and they hop; tap the
 * scene (or "Cheer") and a wave of hops runs out from the statue.
 * Off screen it holds still; under reduced motion it is one still frame and nothing hops.
 */
export function Crowd({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cheerRef = useRef<(x?: number) => void>(() => {});

  // The name drifts slowly against the crowd as the panorama scrolls in.
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.fromTo("[data-depth=name]", { xPercent: 7 }, { xPercent: 0, ease: "none", scrollTrigger: { trigger: ref.current, start: "top bottom", end: "bottom bottom", scrub: MOTION.scrubSlow } });
    },
    { scope: ref },
  );

  useEffect(() => {
    const el = ref.current!;
    const reduced = prefersReducedMotion();

    // A hop: a separate transform on top of the step and sway, so nothing fights.
    const last = new WeakMap<Element, number>();
    const hop = (p: SVGSVGElement, delay = 0, lift = 12) => {
      const now = performance.now();
      if (now + delay - (last.get(p) ?? -1e9) < 700) return;
      last.set(p, now + delay);
      p.animate(
        [
          { transform: "translateY(0) scaleY(1)" },
          { transform: "translateY(0) scaleY(0.94)", offset: 0.14 },
          { transform: `translateY(-${lift}%) scaleY(1.03)`, offset: 0.46 },
          { transform: "translateY(0) scaleY(0.95)", offset: 0.82 },
          { transform: "translateY(0) scaleY(1)" },
        ],
        { duration: 620, delay, easing: "cubic-bezier(.33,.7,.45,1)" },
      );
    };

    // The wave: everyone on screen hops, the nearest to the statue (or the tap) first.
    cheerRef.current = (x?: number) => {
      if (reduced) return;
      const s = el.querySelector(".statue-boil")!.getBoundingClientRect();
      const ox = x ?? s.left + s.width / 2;
      el.querySelectorAll<SVGSVGElement>(".crowd-person").forEach((p) => {
        const r = p.getBoundingClientRect();
        if (r.right < 0 || r.left > window.innerWidth) return;
        hop(p, Math.abs(r.left + r.width / 2 - ox) * 0.75 + Math.random() * 90, 16);
      });
    };

    // Point at someone and they hop (mouse only: on touch a tap is the cheer).
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const p = (e.target as Element).closest?.(".crowd-person");
      if (p) hop(p as SVGSVGElement);
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("button, a")) return;
      cheerRef.current(e.clientX);
    };
    if (!reduced) {
      el.addEventListener("pointerover", onOver);
      el.addEventListener("click", onClick);
    }

    // Scroll and the crowd hurries: every walk, step and sway speeds up with the scroll's
    // speed, then eases back. Rates are pushed a few times a second at most.
    let anims: Animation[] | null = null;
    let lastY = window.scrollY;
    let rate = 1;
    let applied = 1;
    let pushed = 0;
    const tick = (_t: number, dtMs: number) => {
      const y = window.scrollY;
      const v = Math.abs(y - lastY) / Math.max(dtMs, 1); // px per ms
      lastY = y;
      const target = 1 + Math.min(2.4, v * 0.9);
      rate += (target - rate) * (target > rate ? 0.3 : 0.035);
      const now = performance.now();
      const settle = Math.abs(rate - 1) < 0.03 && applied !== 1;
      if ((Math.abs(rate - applied) > 0.06 && now - pushed > 90) || settle) {
        applied = settle ? 1 : rate;
        pushed = now;
        anims ??= el.getAnimations({ subtree: true }).filter((a) => /^crowd-(walk|step|sway)$/.test((a as CSSAnimation).animationName));
        for (const a of anims) a.updatePlaybackRate(applied);
      }
    };

    let live = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting === live) return;
        live = entry.isIntersecting;
        el.toggleAttribute("data-live", live);
        if (reduced) return;
        if (live) {
          lastY = window.scrollY;
          gsap.ticker.add(tick);
        } else {
          // Leaving mid-hurry: come back to a crowd at its own pace.
          gsap.ticker.remove(tick);
          rate = applied = 1;
          anims?.forEach((a) => a.updatePlaybackRate(1));
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      gsap.ticker.remove(tick);
      el.removeEventListener("pointerover", onOver);
      el.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div ref={ref} className="crowd relative h-[clamp(500px,48vw,800px)] overflow-hidden bg-pop text-ink">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <Patterns id="crowd" />
      </svg>
      <div className="crowd-scene" aria-hidden="true">
        <Shade />
        {/* The name, enormous, behind everyone */}
        <div data-depth="name" className="pointer-events-none absolute inset-x-[-10%] top-[9%] flex select-none justify-center">
          <span className="t-name whitespace-nowrap uppercase text-cream" style={{ fontSize: "17cqw" }}>
            {name}
          </span>
        </div>
        <Row index={0} />
        <Row index={1} />
        <Row index={2} />
        <Statue />
        <Row index={3} />
      </div>

      <div className="crowd-ui absolute inset-x-0 top-0 z-[2] flex items-start justify-between gap-4 px-[var(--gutter)] pt-5 max-sm:justify-end">
        <p className="t-label hidden max-w-[16rem] text-ink/80 sm:block">
          <span className="crowd-hint-fine">Point at anyone. Tap the crowd to cheer.</span>
          <span className="crowd-hint-touch">Tap the crowd to cheer.</span>
        </p>
        <button
          type="button"
          onClick={() => cheerRef.current()}
          className="pill-ink t-label shrink-0 whitespace-nowrap transition-transform duration-300 hover:-translate-y-0.5"
        >
          <span aria-hidden="true">✺</span> Cheer
        </button>
      </div>
    </div>
  );
}
