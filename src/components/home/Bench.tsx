"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type RefObject } from "react";
import dynamic from "next/dynamic";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { bench, heroIntro, tourFrame, CARD_SMALL, CARD_THERE } from "@/lib/bench";
import { scrollToTarget } from "@/lib/scroll";
import { webglCapable } from "@/lib/capable";
import { projects, type ProjectSlug } from "@/content/projects";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import type { BenchTargets } from "@/components/bench/BenchCanvas";

/**
 * THE BENCH, DOM SIDE (home hero, any screen with WebGL and room for it, phones included; DESIGN.md v8).
 *
 * The hero sticks inside a tall stage. Scrolling first cranes the camera from the hero over the
 * bench (the crane), then walks it to each project in turn (the tour), then back to the overview.
 * The DOM owns everything a visitor reads or clicks:
 *   - the index rail: every project as a real link (keyboard and screen readers use only this);
 *   - one invisible hit area and one name tag per object, placed each frame by the canvas;
 *   - the label over the object you point at, and his look toward it;
 *   - the tour panel: the project in focus, what it is, and a way in.
 * Opening a project flies the camera to the object first, then plays the usual page transition.
 * Reduced motion keeps the bench, but every camera move becomes a cut.
 */

const BenchCanvas = dynamic(() => import("@/components/bench/BenchCanvas"), { ssr: false });

const N = projects.length;
const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p])) as Record<ProjectSlug, (typeof projects)[number]>;
const FLY_MS = 640;
const SHORT: Record<ProjectSlug, string> = {
  "raya-assistant": "RAYA",
  "esp32-home-automation": "ESP32 Home",
  "ev-charging-stations": "EV Charging",
  "infinos-website": "INFINOS",
  "infinos-app": "Telemetry",
  "brain-matrix": "Brain Matrix",
  "simplein-school": "SIMPLEIN",
  "ai-3d-studio": "AI 3D Studio",
};

let mode: { on: boolean; reason: string } | null = null;
/**
 * Who gets the bench: any screen at least 500 px tall with WebGL and no Save-Data. Phones held
 * upright get it too (21 Dec 2026: the owner wanted the laptop's experience on his phone), turned
 * a quarter so the bench runs up the screen; an Android phone with 4 cores or fewer, or under 4 GB
 * of memory, keeps the lighter card tray, as does a narrow desktop window under 460 px. Reduced
 * motion gets the bench as cuts. When it's off, the console says why, so a missing bench is
 * never a mystery.
 */
function benchMode() {
  if (mode) return mode;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const tall = window.matchMedia("(min-height: 500px)").matches;
  const phone = window.matchMedia("(max-width: 767px) and (hover: none)").matches;
  // Never judge by core count alone: Safari hides it (every iPhone says 2), which once kept the
  // bench off every iPhone. Only a browser that also reports its memory (Chrome on Android) is
  // telling the truth here; the canvas times the GPU itself before it shows (BenchCanvas, probe).
  const weak = phone && nav.deviceMemory !== undefined && (nav.deviceMemory < 4 || (nav.hardwareConcurrency || 8) <= 4);
  const big = tall && (phone || window.matchMedia("(min-width: 768px)").matches || window.matchMedia("(min-width: 460px) and (hover: hover) and (pointer: fine)").matches);
  const gl = webglCapable();
  const reason = !big ? "screen too small (under 500 px tall, or a desktop window under 460 px wide)" : weak ? "a lighter phone (4 cores or fewer, or under 4 GB of memory)" : gl.reason;
  mode = { on: !reason, reason };
  if (reason) console.info(`[bench] showing the card layout instead of the 3D bench: ${reason}.`);
  return mode;
}
const benchCapable = () => benchMode().on;
const noSubscribe = () => () => {};

/** Whether this visit gets the bench (false on the server and in every fallback). */
export function useBenchMode() {
  const on = useSyncExternalStore(noSubscribe, benchCapable, () => false);
  useEffect(() => {
    if (!on) return;
    document.documentElement.dataset.bench = "";
    return () => {
      delete document.documentElement.dataset.bench;
    };
  }, [on]);
  return on;
}

/** Loads three.js only once the intro has played (on idle), or at once if the visitor starts scrolling. */
function useLoadCanvas() {
  const [load, setLoad] = useState(false);
  useEffect(() => {
    let idle = 0;
    const go = () => setLoad(true);
    const t = window.setTimeout(() => {
      idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(go, { timeout: 2000 }) : window.setTimeout(go, 200);
    }, 1300);
    const onScroll = () => go();
    window.addEventListener("scroll", onScroll, { passive: true, once: true });
    return () => {
      window.clearTimeout(t);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return load;
}

/** The canvas reads these every frame; they are written outside render (effects and ref callbacks). */
function bindTargets(t: BenchTargets, els: Pick<BenchTargets, "label">) {
  Object.assign(t, els);
}
function bindHit(t: BenchTargets, slug: ProjectSlug, el: HTMLElement | null) {
  t.hits[slug] = el;
}
function bindTag(t: BenchTargets, slug: ProjectSlug, el: HTMLElement | null) {
  t.tags[slug] = el;
}

/** Where the crane ends (the overview) and where the tour ends, in page pixels. */
export const craneEnd = () => ScrollTrigger.getById("crane")?.end ?? null;
const tourEnd = () => ScrollTrigger.getById("bench-tour")?.end ?? null;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Stand = { cx: number; bottom: number; w: number; h: number };

/**
 * His card's own path, worked out from the scroll alone: one arc from the middle of the hero down
 * to the bottom-right corner, where he watches the bench. (It used to be placed by the 3D canvas,
 * riding the bench's edge: it dipped and wobbled on the way, and stood still whenever the canvas
 * hadn't loaded or missed a frame.) On phones there is no free corner, so he steps back and away.
 */
function placeCard(c: HTMLElement, r: Stand, p: number) {
  if (p <= 0.0005) {
    c.style.transform = "";
    c.style.opacity = "";
    return;
  }
  const phone = r.w / r.h < 0.75;
  const s = 1 + (CARD_SMALL - 1) * smooth(0, CARD_THERE, p);
  const u = phone ? 0 : smooth(0.03, 0.72, p);
  const dx = (r.w - 96 - r.cx) * u;
  const dy = (r.h - 14 - r.bottom) * smooth(0, 0.4, p) - Math.sin(Math.PI * u) * r.h * 0.05;
  c.style.opacity = phone ? (1 - smooth(0.3, CARD_THERE, p)).toFixed(3) : "";
  c.style.transformOrigin = `${r.cx.toFixed(1)}px ${r.bottom.toFixed(1)}px`;
  c.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
}

export function Bench({ hero, card, fig }: { hero: RefObject<HTMLElement | null>; card: RefObject<HTMLDivElement | null>; fig: RefObject<HTMLDivElement | null> }) {
  const load = useLoadCanvas();
  const labelRef = useRef<HTMLDivElement>(null);
  const hitsRef = useRef<HTMLDivElement>(null);
  const [targets] = useState<BenchTargets>(() => ({ hits: {}, tags: {}, label: null }));
  const [hover, setHover] = useState<ProjectSlug | null>(null);
  const [current, setCurrent] = useState(-1);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const [poster, setPoster] = useState(false);
  const posterRef = useRef<HTMLImageElement>(null);
  const bypass = useRef(false);

  // Hand the canvas its DOM targets.
  useEffect(() => bindTargets(targets, { label: labelRef.current }), [targets]);

  // Mirror the shared state into the few bits of DOM that show it.
  useEffect(
    () =>
      bench.subscribe((s) => {
        const t = tourFrame(s.step, N);
        setHover(s.hover);
        setCurrent(t.current);
        const overview = s.crane > 0.82 && t.w < 0.1;
        hitsRef.current?.toggleAttribute("data-on", overview);
        hero.current?.toggleAttribute("data-bench-on", s.crane > 0.82);
        hero.current?.toggleAttribute("data-touring", t.w > 0.35);
        hero.current?.toggleAttribute("data-toured", s.step >= N);
        hero.current?.toggleAttribute("data-flying", !!s.focus);
        // No visible load: until the 3D bench has drawn, its still stands in, arriving as the crane does.
        if (s.crane > 0.02) setPoster(true);
        if (posterRef.current) posterRef.current.style.opacity = String(Math.min(1, Math.max(0, (s.crane - 0.3) / 0.55)) * (1 - t.w));
      }),
    [hero],
  );

  // His card follows the scroll itself, in the same tick (see placeCard).
  useEffect(() => {
    const root = hero.current;
    const c = card.current;
    const f = fig.current;
    if (!root || !c || !f) return;
    let stand: Stand;
    let shown = -1;
    const place = () => {
      const p = bench.get().crane;
      if (p === shown) return;
      shown = p;
      placeCard(c, stand, p);
    };
    // offset sizes ignore transforms, so this is right in the middle of the intro or the crane too.
    const measure = () => {
      stand = { cx: root.offsetWidth / 2, bottom: f.offsetTop + f.offsetHeight * 0.99, w: root.offsetWidth, h: root.offsetHeight };
      shown = -1;
      place();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    ro.observe(f);
    const off = bench.subscribe(place);
    return () => {
      ro.disconnect();
      off();
      placeCard(c, stand, 0);
    };
  }, [hero, card, fig]);

  // On the tour he looks at the project in focus, and keeps looking as the camera moves it.
  useEffect(() => {
    if (current < 0) return;
    bench.set({ lookAt: targets.hits[projects[current].slug] ?? null });
    return () => bench.set({ lookAt: null });
  }, [current, targets]);

  // The crane, then the tour: the hero sticks and scrolling moves the camera (1:1, never hijacked).
  useGSAP(
    () => {
      const root = hero.current;
      const stage = root?.parentElement;
      if (!root || !stage) return;
      const reduced = reducedMotion();
      const proxy = { p: 0 };
      const from = { immediateRender: false };
      const craneLen = () => window.innerHeight * 1.3;
      // Reduced motion: the crane is a cut, half way through its scroll.
      const setCrane = (p: number) => bench.set({ crane: reduced ? (p > 0.5 ? 1 : 0) : p });
      // (A re-measure rewinds the timeline and restores it silently, so onRefresh says where it is.)
      const tl = gsap.timeline({
        // scrub: true, because Lenis already smooths the scroll: smoothing it again made the crane trail the page.
        scrollTrigger: { id: "crane", trigger: stage, start: "top top", end: () => `+=${craneLen()}`, scrub: true, invalidateOnRefresh: true, onRefresh: (self) => setCrane(self.progress) },
      });
      const onCrane = () => {
        if (proxy.p > 0 && heroIntro.tl && heroIntro.tl.progress() < 1) heroIntro.tl.progress(1);
        setCrane(proxy.p);
      };
      tl.to(proxy, { p: 1, duration: 1, ease: "none", onUpdate: onCrane }, 0)
        .fromTo(root.querySelector("h1"), { yPercent: 0, autoAlpha: 1 }, { yPercent: -45, autoAlpha: 0, duration: 0.42, ease: "power1.in", ...from }, 0.04)
        .fromTo(root.querySelectorAll("[data-sticker]"), { yPercent: 0, autoAlpha: 1 }, { yPercent: -160, autoAlpha: 0, duration: 0.3, ease: "power1.in", ...from }, 0)
        .fromTo(root.querySelectorAll("[data-lead], [data-see-work]"), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.14, ...from }, 0)
        .fromTo(root.querySelectorAll("[data-bench-ui]"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out", ...from }, 0.8);

      // The tour: one unit of scroll per project, plus one to arrive and one to leave.
      const tour = ScrollTrigger.create({
        id: "bench-tour",
        trigger: stage,
        start: () => `top+=${craneLen()} top`,
        end: "bottom bottom",
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          let u = self.progress * (N + 1);
          // Reduced motion: hold on each project and cut between them.
          if (reduced) u = u < 0.25 ? -1 : u > N + 0.6 ? N + 1 : 0.5 + Math.min(N - 1, Math.floor(u - 0.25));
          bench.set({ step: self.progress <= 0 ? -1 : u });
        },
        onLeaveBack: () => bench.set({ step: -1 }),
      });
      // The stage grows when bench mode switches on (after these triggers exist). Re-measure on any
      // change of its size: with reduced motion there is no smooth scroll to do it for us.
      let t = 0;
      const ro = new ResizeObserver(() => {
        window.clearTimeout(t);
        t = window.setTimeout(() => ScrollTrigger.refresh(), 60);
      });
      ro.observe(stage);
      return () => {
        ro.disconnect();
        window.clearTimeout(t);
        tour.kill();
        bench.set({ crane: 0, step: -1, hover: null, focus: null, look: null, lookAt: null });
      };
    },
    { scope: hero, dependencies: [] },
  );

  /** Point at (or focus) a project: it lifts, and he looks at it. */
  const point = useCallback(
    (slug: ProjectSlug | null) => {
      if (tourFrame(bench.get().step, N).w > 0.1) return;
      const el = slug ? targets.hits[slug] : null;
      const r = el?.getBoundingClientRect();
      bench.set({ hover: slug, look: r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.4 } : null });
    },
    [targets],
  );

  /** Opening a project: the camera flies to it, then the page transition plays. */
  const open = useCallback(
    (slug: ProjectSlug) => (e: MouseEvent<HTMLAnchorElement>) => {
      if (bypass.current) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const a = e.currentTarget;
      bench.set({ hover: slug, focus: slug });
      window.setTimeout(
        () => {
          bypass.current = true;
          a.click();
          bypass.current = false;
        },
        reducedMotion() ? 0 : FLY_MS,
      );
    },
    [],
  );

  /** Keyboard users who Tab into the rail before scrolling get the bench brought up for them. */
  const finishCrane = () => {
    const end = craneEnd();
    if (end !== null && bench.get().crane < 0.82) scrollToTarget(end, { immediate: true });
  };
  const skipTour = () => {
    const end = tourEnd();
    if (end !== null) scrollToTarget(end + 4, { duration: 0.9 });
  };

  const shown = hover ? bySlug[hover] : null;
  const cur = current >= 0 ? projects[current] : null;

  return (
    <>
      {poster && (!ready || lost) && (
        // A still render of the bench at the end of the crane (public/bench/overview.webp): decorative.
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={posterRef} src="/bench/overview.webp" alt="" aria-hidden="true" decoding="async" className="bench-poster pointer-events-none absolute inset-0 z-[2] h-full w-full object-cover" style={{ opacity: Math.min(1, Math.max(0, (bench.get().crane - 0.3) / 0.55)) }} />
      )}
      {load && !lost && <BenchCanvas hero={hero} targets={targets} onReady={() => setReady(true)} onLost={() => setLost(true)} />}

      {/* Name tags under the objects (aria-hidden: the rail carries the same names as links) */}
      <div className="pointer-events-none absolute inset-0 z-[4]" aria-hidden="true">
        {projects.map((p) => (
          <span key={p.slug} ref={(el) => bindTag(targets, p.slug, el)} className="bench-tag t-label absolute left-0 top-0 whitespace-nowrap rounded-full border-2 border-ink bg-cream px-2.5 py-1 text-ink" style={{ opacity: 0 }}>
            <span className="text-ink/70">{p.index}</span> {SHORT[p.slug]}
          </span>
        ))}
      </div>

      {/* Hit areas: one per object, placed by the canvas every frame (pointer only; the rail is the keyboard path). */}
      <div ref={hitsRef} className="bench-hits absolute inset-0 z-[5]" aria-hidden="true" data-ready={ready ? "" : undefined}>
        {projects.map((p) => (
          <ProjectLink
            key={p.slug}
            href={`/projects/${p.slug}`}
            tabIndex={-1}
            ref={(el: HTMLAnchorElement | null) => bindHit(targets, p.slug, el)}
            onPointerEnter={() => point(p.slug)}
            onPointerLeave={() => point(null)}
            onClick={open(p.slug)}
            className="bench-hit absolute left-0 top-0"
          >
            <span className="sr-only">{p.title}</span>
          </ProjectLink>
        ))}
      </div>

      {/* The label over the object you point at */}
      <div ref={labelRef} className="bench-label pointer-events-none absolute left-0 top-0 z-[6]" data-on={shown ? "" : undefined} aria-hidden="true">
        {shown && (
          <div className="sticker flex-col items-start gap-1 whitespace-nowrap px-4 py-2.5">
            <span className="t-label text-ink/70">
              {shown.index} · {shown.category}
            </span>
            <span className="text-[1.15rem] font-extrabold leading-none tracking-[-0.02em]">{shown.title}</span>
            {/* What it is, in one line, so the bench explains the work without a click */}
            <span className="max-w-[19rem] whitespace-normal text-[0.9rem] font-medium leading-snug text-ink/80">{shown.eight.what}</span>
            <span className="t-label text-pop-deep">{shown.status.label}</span>
          </div>
        )}
      </div>

      {/* The index rail: every project, as a real link */}
      <nav data-bench-ui aria-labelledby="bench-title" onFocus={finishCrane} className="bench-ui bench-rail absolute left-[var(--gutter)] top-[calc(var(--header-h)+1.25rem)] z-[7] w-[clamp(13rem,19vw,17.5rem)]">
        <div className="chunky max-h-[calc(100svh-var(--header-h)-3rem)] overflow-auto px-5 py-4">
          <h2 id="bench-title" className="t-label text-ink/70">
            On the bench · {N} projects
          </h2>
          <ol className="mt-3 space-y-0.5">
            {projects.map((p) => (
              <li key={p.slug}>
                <ProjectLink
                  href={`/projects/${p.slug}`}
                  onPointerEnter={() => point(p.slug)}
                  onPointerLeave={() => point(null)}
                  onFocus={() => point(p.slug)}
                  onBlur={() => point(null)}
                  onClick={open(p.slug)}
                  data-hot={hover === p.slug ? "" : undefined}
                  className="bench-rail-item group flex items-baseline gap-3 rounded-lg px-2 py-1.5 text-ink outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ink"
                >
                  <span className="t-label w-5 shrink-0 text-ink/70">{p.index}</span>
                  <span className="min-w-0">
                    <span className={`block text-[1.02rem] font-bold leading-tight tracking-[-0.01em] ${hover === p.slug ? "hl" : ""}`}>{p.title}</span>
                    <span className="t-label block leading-snug text-ink/70">{p.status.label}</span>
                  </span>
                </ProjectLink>
              </li>
            ))}
          </ol>
          <PageLink href="/projects" className="t-label mt-3 inline-block text-ink/80 underline-offset-4 hover:underline">
            All as cards →
          </PageLink>
        </div>
      </nav>

      {/* The scroll hint at the overview: the tour starts below */}
      <p data-bench-ui className="bench-ui bench-hint t-label pointer-events-none absolute bottom-[clamp(1.25rem,4svh,2.5rem)] left-1/2 z-[7] -translate-x-1/2 w-max whitespace-nowrap rounded-full border-2 border-ink bg-cream px-4 py-2 text-ink max-sm:bottom-auto max-sm:top-[calc(var(--header-h)+0.6rem)]" aria-hidden="true">
        <span className="max-sm:hidden">Scroll to walk through each project ↓</span>
        <span className="sm:hidden">Scroll for the tour ↓</span>
      </p>

      {/* The tour panel: the project the camera is on */}
      <aside className="bench-panel absolute left-[var(--gutter)] top-[calc(var(--header-h)+1.25rem)] z-[8] w-[min(25rem,calc(100%-2*var(--gutter)))] max-sm:top-auto max-sm:bottom-[max(0.9rem,env(safe-area-inset-bottom))]" aria-label="Project in focus">
        {cur && (
          <div key={cur.slug} className="bench-panel-card chunky px-6 py-5 max-sm:px-5 max-sm:py-4">
            <p className="t-label text-ink/70">
              {String(current + 1).padStart(2, "0")} / {String(N).padStart(2, "0")} · {cur.category}
            </p>
            <h3 className="t-name mt-2 text-[clamp(1.6rem,2.6vw,2.6rem)] leading-[0.95]">{cur.title}</h3>
            <p className="t-label mt-2 text-pop-deep">{cur.status.label}</p>
            <p className="mt-3 text-[1rem] leading-snug text-ink/85 max-sm:line-clamp-2 max-sm:text-[0.92rem]">{cur.oneLine}</p>
            <ul className="mt-4 flex flex-wrap gap-1.5 max-sm:hidden" aria-label="Built with">
              {cur.stack.slice(0, 5).map((s) => (
                <li key={s} className="t-label rounded-full border-2 border-ink/80 px-2.5 py-0.5">
                  {s}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-3 max-sm:mt-4">
              <ProjectLink href={`/projects/${cur.slug}`} onClick={open(cur.slug)} className="pill-ink t-label max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
                Open the project →
              </ProjectLink>
              <button type="button" onClick={skipTour} className="t-label text-ink/80 underline-offset-4 hover:underline max-sm:min-h-11 max-sm:px-1">
                Skip the tour ↓
              </button>
            </div>
            {/* Progress through the tour */}
            <ol className="mt-5 flex gap-1.5 max-sm:mt-4" aria-hidden="true">
              {projects.map((p, i) => (
                <li key={p.slug} className={`h-1.5 flex-1 rounded-full ${i === current ? "bg-ink" : i < current ? "bg-ink/45" : "bg-ink/15"}`} />
              ))}
            </ol>
          </div>
        )}
      </aside>
    </>
  );
}
