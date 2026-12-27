"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { projects } from "@/content/projects";
import { ProjectLink } from "@/components/chrome/Links";
import { webglCapable } from "@/lib/capable";
import { crispDpr } from "@/lib/crisp";
import { breathe } from "@/lib/idle";
import { prefersReducedMotion } from "@/lib/hooks";
import { bulb, createDots, pictureOf, type Dots, type Picture } from "./particles";

/** The order ideas turn into things: what he's building now comes first. */
const ORDER = ["ev-charging-stations", "raya-assistant", "infinos-website", "brain-matrix", "esp32-home-automation", "simplein-school", "ai-3d-studio", "infinos-app"].map((s) => projects.find((p) => p.slug === s)!);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const noSubscribe = () => () => {};
const canPlay = () => !prefersReducedMotion() && webglCapable().ok;
const FLIGHT = 1.9; // seconds from one picture to the next

/**
 * AN IDEA BECOMES A PRODUCT. The headline, acted out: loose sparks gather into a light bulb as the
 * section arrives, and as you scroll on the bulb bursts and its dots rebuild themselves as the
 * thing he's building now. After that every press of the button breaks the object up and makes
 * another of the eight. Dots part around a cursor or a finger.
 * No WebGL, or reduced motion: the headline beside a picture, and the button still changes it.
 */
export function IdeaStage() {
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLHeadingElement>(null);
  // The room for the scene is there from the start, so the page never grows under a reader.
  const tall = useSyncExternalStore(noSubscribe, canPlay, () => false);
  const [live, setLive] = useState(false);
  const [at, setAt] = useState(0); // which project
  const [made, setMade] = useState(false); // is it an object yet, or still an idea
  const next = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!canPlay()) return;
    const el = track.current!;
    const cv = canvas.current!;
    const n = window.innerWidth < 768 ? 18000 : 38000;
    let dots: Dots | null = null;
    let raf = 0;
    let near = false;
    let gone = false;
    let from: Picture;
    let to: Picture;
    let index = 0;
    let started = 0; // when the current flight began, once the visitor is choosing
    let choosing = false;
    let busy = false;
    let t = 0;
    let isMade = false;
    const mouse = { x: -999, y: -999, push: 0, want: 0 };
    const cache = new Map<number, Promise<Picture>>();
    const load = (i: number) => {
      if (!cache.has(i)) cache.set(i, pictureOf(`/bench/${ORDER[i].slug}.webp`, n));
      return cache.get(i)!;
    };

    // Where the picture and the headline are on the canvas: they only move when something resizes.
    let box: [number, number, number] = [0, 0, 1];
    let text: [number, number, number, number] = [0, 0, 0, 0];
    const measure = () => {
      const c = cv.getBoundingClientRect();
      const s = slot.current!.getBoundingClientRect();
      const h = words.current!.getBoundingClientRect();
      box = [s.left - c.left + s.width / 2, s.top - c.top + s.height / 2, Math.min(s.width, s.height / 0.86)];
      text = [h.left - c.left, h.top - c.top, h.right - c.left, h.bottom - c.top];
      dots?.resize();
    };

    const frame = (ms: number) => {
      raf = near ? requestAnimationFrame(frame) : 0;
      if (!dots) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const loose = 1 - clamp((vh * 0.82 - r.top) / (vh * 0.72));
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      const goal = choosing ? clamp((ms - started) / 1000 / FLIGHT) : clamp((p - 0.12) / 0.62);
      t = choosing ? goal : t + (goal - t) * 0.12;
      const nowMade = choosing || t > 0.6;
      if (nowMade !== isMade) setMade((isMade = nowMade));
      if (choosing && goal === 1) busy = false;
      mouse.push += (mouse.want - mouse.push) * 0.1;
      dots.draw({ time: ms / 1000, t, loose, mx: mouse.x, my: mouse.y, push: mouse.push, box, words: text });
    };

    const boot = async () => {
      // Well before it's seen, and a piece at a time: all at once this froze the page three times over.
      const d = await createDots(cv, n, (w, h) => crispDpr(w, h, 2_600_000));
      if (!d) return;
      const first = await load(0).catch(() => null);
      if (!first || gone) return d.dispose();
      await breathe();
      from = await bulb(n);
      to = first;
      await breathe();
      if (gone) return d.dispose();
      d.setPair(from, to);
      await breathe();
      dots = d;
      measure();
      // One frame now, unseen, so the graphics chip has everything before it matters.
      dots.draw({ time: 0, t: 0, loose: 1, mx: -999, my: -999, push: 0, box, words: text });
      await breathe();
      if (gone) return;
      setLive(true);
      next.current = async () => {
        if (busy) return;
        busy = true;
        const i = (index + (isMade ? 1 : 0)) % ORDER.length;
        const pic = await load(i).catch(() => null);
        if (!pic || gone) return void (busy = false);
        if (isMade) {
          from = to;
          to = pic;
          d.setPair(from, to);
          started = performance.now();
        } else started = performance.now() - t * FLIGHT * 1000;
        index = i;
        choosing = true;
        setAt(i);
        load((i + 1) % ORDER.length).catch(() => {});
      };
    };
    // Set up while it's still two and a half screens away; draw only while it can be seen.
    let booted = false;
    const early = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || booted) return;
        booted = true;
        early.disconnect();
        void boot();
      },
      { rootMargin: "250% 0px" },
    );
    early.observe(el);
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        if (near && !raf) raf = requestAnimationFrame(frame);
      },
      { rootMargin: "12% 0px" },
    );
    io.observe(el);
    const ro = new ResizeObserver(measure);
    for (const x of [cv, slot.current!, words.current!]) ro.observe(x);
    const move = (e: PointerEvent) => {
      const c = cv.getBoundingClientRect();
      mouse.x = e.clientX - c.left;
      mouse.y = e.clientY - c.top;
      mouse.want = 1;
    };
    const leave = () => (mouse.want = 0);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", move);
    for (const k of ["pointerleave", "pointerup", "pointercancel"]) el.addEventListener(k, leave);
    return () => {
      gone = true;
      near = false;
      cancelAnimationFrame(raf);
      early.disconnect();
      io.disconnect();
      ro.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      for (const k of ["pointerleave", "pointerup", "pointercancel"]) el.removeEventListener(k, leave);
      dots?.dispose();
    };
  }, []);

  const project = ORDER[at];
  const showing = made || !live;
  return (
    <div ref={track} className="idea" data-tall={tall || undefined}>
      <div className="idea-stage">
        <canvas ref={canvas} aria-hidden="true" className="idea-canvas" />
        <h2 ref={words} id="intro-title" className="t-name idea-words" data-made={showing || undefined}>
          I build what goes between <span className="idea-a">an idea</span> and <span className="idea-b">a product that works.</span>
        </h2>
        <div ref={slot} className="idea-slot">{!live && <Image src={`/bench/${project.slug}.webp`} alt="" width={1000} height={760} sizes="(min-width: 768px) 46vw, 90vw" />}</div>
        <div className="idea-foot">
          <button type="button" className="pill-cream" onClick={() => (next.current ? next.current() : setAt((i) => (i + 1) % ORDER.length))}>
            {showing ? "Build another" : "Build it"}
          </button>
          <p aria-live="polite" className="idea-name" data-on={showing || undefined}>
            {showing && (
              <ProjectLink key={project.slug} href={`/projects/${project.slug}`} className="idea-link">
                {project.title}
              </ProjectLink>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
