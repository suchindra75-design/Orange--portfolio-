"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { Project, Tone } from "@/content/projects";
import { gsap, MOTION, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { webglCapable } from "@/lib/capable";
import { scrollToTarget } from "@/lib/scroll";
import { ProjectLink } from "@/components/chrome/Links";
import type { At } from "./SpiralCanvas";

const SpiralCanvas = dynamic(() => import("./SpiralCanvas"), { ssr: false });

const TONE: Record<Tone, string> = { live: "#2FA36B", dev: "#FF5A1F", concept: "#E8A317", prelaunch: "#B5573A", built: "#8A7A6C" };

/** Wide screens with motion allowed: the same test the stylesheet uses to show the spiral. */
const WIDE = "(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)";

const noSubscribe = () => () => {};
const spiralCapable = () => window.matchMedia(WIDE).matches && webglCapable().ok;

/**
 * Each project holds at the front for half of its share of the scroll, then the coil turns to the
 * next one: s is raw progress in projects, the result the index the scene shows.
 */
function hold(s: number, n: number) {
  const i = Math.min(n - 1, Math.floor(s));
  const u = s - i;
  const k = Math.min(1, Math.max(0, (u - 0.25) / 0.5));
  return Math.min(n - 1, i + k * k * (3 - 2 * k));
}

/**
 * THE SPIRAL (/projects, wide screens). The stage holds still (CSS sticky) while scrolling turns a
 * coil of jumper wire, bringing each project's object round to the front; a panel beside it says
 * what that project is. The index on the left is the real list of links (keyboard and screen
 * readers use only it); the canvas is decoration that also takes clicks. Everyone else, and any
 * visit without WebGL, gets the card grid instead (`.spiral-alt`, chosen by the stylesheet first).
 */
export function Spiral({ projects }: { projects: Project[] }) {
  const n = projects.length;
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const rail = useRef<(HTMLAnchorElement | null)[]>([]);
  const [at] = useState<At>(() => ({ f: 0 }));
  const draw = useRef<() => void>(() => {});
  const [active, setActive] = useState(0);
  const load = useSyncExternalStore(noSubscribe, spiralCapable, () => false);

  // No WebGL on a wide screen: the stylesheet shows the cards instead.
  useEffect(() => {
    if (!window.matchMedia(WIDE).matches) return;
    const gl = webglCapable();
    if (gl.ok) return;
    document.documentElement.dataset.nogl = "";
    console.info(`[spiral] showing the card grid instead of the 3D spiral: ${gl.reason}.`);
  }, []);

  useGSAP(
    () => {
      if (!load) return;
      const st = { s: 0 };
      gsap.to(st, {
        s: n - 1,
        ease: "none",
        scrollTrigger: { id: "spiral", trigger: track.current, start: "top top", end: "bottom bottom", scrub: MOTION.scrub },
        onUpdate() {
          const f = hold(st.s, n);
          at.f = f;
          setActive(Math.round(f));
          draw.current();
        },
      });
    },
    { scope: root, dependencies: [load, n] },
  );

  /** Scroll so project i is at the front (used by keyboard focus on the index and by clicks on the coil). */
  const goTo = (i: number) => {
    const t = ScrollTrigger.getById("spiral");
    if (!t) return;
    // The middle of project i's hold.
    const s = i === 0 ? 0 : i === n - 1 ? n - 1 : i;
    scrollToTarget(t.start + ((t.end - t.start) * s) / (n - 1));
  };

  const p = projects[active];

  return (
    <section ref={root} className="spiral" aria-labelledby="spiral-title">
      <h2 id="spiral-title" className="sr-only">
        Main projects
      </h2>
      <div ref={track} className="spiral-track" style={{ ["--n" as string]: n }}>
        <div className="spiral-stage">
          <div className="spiral-canvas" aria-hidden="true">
            {load && (
              <SpiralCanvas
                projects={projects}
                at={at}
                onInvalidate={(fn) => {
                  draw.current = fn;
                  fn();
                }}
                onPick={(i) => (i === active ? rail.current[i]?.click() : goTo(i))}
              />
            )}
          </div>

          <ol className="spiral-rail">
            {projects.map((q, i) => (
              <li key={q.slug}>
                <ProjectLink
                  ref={(el) => {
                    rail.current[i] = el;
                  }}
                  href={`/projects/${q.slug}`}
                  data-active={i === active || undefined}
                  className="spiral-link"
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && goTo(i)}
                >
                  <span className="t-label">{q.index}</span>
                  <span className="spiral-link-name">{q.title}</span>
                  <span className="sr-only">
                    , {q.subtitle}. {q.oneLine} Status: {q.status.label}.
                  </span>
                </ProjectLink>
              </li>
            ))}
          </ol>

          {/* What the project in front is. The index holds the same words for screen readers. */}
          <div className="spiral-panel chunky" aria-hidden="true">
            <div key={p.slug} className="spiral-panel-body">
              <p className="t-label text-muted">
                {p.index} · {p.category}
              </p>
              <p className="t-name mt-2 text-[clamp(2rem,3vw,2.8rem)] leading-[0.95] tracking-[-0.04em]">{p.title}</p>
              <p className="mt-1 text-[1rem] font-medium text-ink/70">{p.subtitle}</p>
              <p className="mt-4 text-[0.98rem] leading-[1.45] text-ink/85">{p.oneLine}</p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="t-label inline-flex items-center gap-2 rounded-full border-2 border-ink px-2.5 py-1">
                  <i className="inline-block size-2 rounded-full" style={{ background: TONE[p.status.tone] }} />
                  {p.status.label}
                </span>
                <ProjectLink href={`/projects/${p.slug}`} tabIndex={-1} className="pill-ink">
                  Open the project
                </ProjectLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
