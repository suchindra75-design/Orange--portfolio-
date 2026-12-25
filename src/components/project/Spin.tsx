"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import type { Project } from "@/content/projects";
import { gsap, MOTION, useGSAP } from "@/lib/gsap";
import { webglCapable } from "@/lib/capable";
import type { Turn } from "./SpinCanvas";

const SpinCanvas = dynamic(() => import("./SpinCanvas"), { ssr: false });

/**
 * IN 8 SECONDS, TURNED OVER (every project page). The project's object from the bench turns once
 * as you scroll, and the four answers a reviewer looks for first land around it one by one, then
 * stay. Every line is the project's own data (`project.eight`, `project.status`): nothing new.
 *
 *   pin    wide screens with WebGL: the stage holds still (CSS sticky) while the object turns.
 *   deck   phones held upright with WebGL: the object holds at the top of the screen, turning,
 *          while the answers are dealt over each other below it (CSS sticky).
 *   turn   other narrower screens with WebGL: the object turns as it passes, the answers are cards below.
 *   still  everyone else (reduced motion, Save-Data, no WebGL, before hydration): the bench's still
 *          of the object above the cards. Nothing moves.
 */

type Mode = "still" | "turn" | "deck" | "pin";

const noSubscribe = () => () => {};
function readMode(): Mode {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !webglCapable().ok) return "still";
  if (window.matchMedia("(max-width: 767px) and (min-height: 560px) and (orientation: portrait)").matches) return "deck";
  return window.matchMedia("(min-width: 1024px) and (min-height: 640px)").matches ? "pin" : "turn";
}

/** When each answer lands, as a share of the turn. */
const AT = [0.08, 0.26, 0.44, 0.62, 0.8];
const TILT = [-1.6, 1.2, -1, 1.4, -0.8];
/** How far each answer drifts against the scroll while the stage holds (px over the whole turn). */
const DRIFT = [-38, 30, -26, 42, -18];

export function Spin({ project }: { project: Project }) {
  const mode = useSyncExternalStore(noSubscribe, readMode, () => "still" as Mode);
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const object = useRef<HTMLDivElement>(null);
  // Mutable, read by the scene each frame (state holds the one object; it never re-renders).
  const [turn] = useState<Turn>(() => ({ p: 0 }));
  const draw = useRef<() => void>(() => {});
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);

  const answers: [string, string][] = [
    ["What it is", project.eight.what],
    ["What I did", project.eight.did],
    ["The hard part", project.eight.hard],
    ["What changed", project.eight.changed],
    ["Status", project.status.label],
  ];

  // Load three.js only when the section is about a screen away.
  useEffect(() => {
    if (mode === "still" || !track.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setLoad(true), { rootMargin: "100% 0px" });
    io.observe(track.current);
    return () => io.disconnect();
  }, [mode]);

  useGSAP(
    () => {
      if (mode === "still") return;
      const notes = gsap.utils.toArray<HTMLElement>("[data-note]", root.current);
      const landed = new Set<number>();
      const land = (i: number) => {
        landed.add(i);
        gsap.fromTo(
          notes[i],
          { y: 34, scale: 0.94, rotate: TILT[i] * 2.4, opacity: 0 },
          { y: 0, scale: 1, rotate: TILT[i], opacity: 1, duration: 0.6, ease: MOTION.settle, overwrite: true },
        );
      };
      if (mode === "pin") gsap.set(notes, { opacity: 0 });
      gsap.to(turn, {
        p: 1,
        ease: "none",
        scrollTrigger:
          mode === "pin"
            ? { trigger: track.current, start: "top top", end: "bottom bottom", scrub: MOTION.scrub }
            : mode === "deck"
              ? { trigger: track.current, start: "top 75%", end: "bottom bottom", scrub: MOTION.scrub }
              : { trigger: object.current, start: "top bottom", end: "bottom top", scrub: MOTION.scrub },
        onUpdate() {
          const p = turn.p;
          draw.current();
          if (mode !== "pin") return;
          // Answers land once and stay: something you are reading never disappears under you.
          AT.forEach((a, i) => p >= a && !landed.has(i) && land(i));
          notes.forEach((n, i) => (n.style.translate = `0 ${(DRIFT[i] * (p - 0.5)).toFixed(1)}px`));
        },
      });
    },
    { scope: root, dependencies: [mode] },
  );

  return (
    <section ref={root} data-spin={mode} className="spin" aria-labelledby="eight-title">
      <div className="section pt-[clamp(3rem,8svh,5rem)]">
        <p className="t-label flex items-center gap-4 text-[var(--w-muted)]">
          <span className="text-[var(--w-accent)]">00</span>
          <span id="eight-title">In 8 seconds</span>
          <span aria-hidden="true" className="h-px flex-1 bg-current opacity-25" />
        </p>
      </div>
      <div ref={track} className="spin-track">
        <div className="spin-stage">
          <div ref={object} className="spin-object" aria-hidden="true">
            {/* The bench's still of the object holds the place until the 3D one has drawn. */}
            <Image src={`/bench/${project.slug}.webp`} alt="" width={560} height={560} sizes="(max-width: 1023px) 70vw, 34rem" className="spin-still" data-gone={ready || undefined} />
            {load && (
              <div className="spin-canvas">
                <SpinCanvas
                  slug={project.slug}
                  turn={turn}
                  onInvalidate={(fn) => {
                    draw.current = fn;
                    fn();
                  }}
                  onReady={() => setReady(true)}
                />
              </div>
            )}
          </div>
          <dl className="spin-notes">
            {answers.map(([k, v], i) => (
              <div key={k} data-note={i} style={{ ["--i" as string]: i, ["--tilt" as string]: `${TILT[i]}deg` }} className="spin-note chunky-w p-6 md:p-7">
                <dt className="t-label text-[var(--w-muted)]">{k}</dt>
                <dd className="mt-3 text-[0.98rem] leading-[1.5]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {project.numbers && (
        <div className="section">
          <ul className="mt-12 flex flex-wrap gap-x-[clamp(2rem,6vw,5rem)] gap-y-8">
            {project.numbers.map((n) => (
              <li key={n.label}>
                <p className="t-name text-[clamp(3.4rem,8vw,7.5rem)] tracking-[-0.05em]">{n.value}</p>
                <p className="t-label mt-3 text-[var(--w-muted)]">{n.label}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
