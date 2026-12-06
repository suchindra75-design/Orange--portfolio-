"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { site } from "@/content/site";
import { projects } from "@/content/projects";

const STACK = ["Python", "React", "Three.js", "ESP32", "Gemini", "TypeScript", "Flutter", "Postgres", "Blender", "FastAPI", "Next.js", "Embedded C"];

function Ribbon({ items, dir, tone, className }: { items: string[]; dir: 1 | -1; tone: "pop" | "ink"; className: string }) {
  // Two copies of the run, so the track can loop by sliding exactly half its width.
  const run = [...items, ...items];
  return (
    <div aria-hidden="true" className={`ribbon ribbon--${tone} ${className}`} data-dir={dir}>
      <div className="ribbon-track">
        {run.map((t, i) => (
          <span key={i} className="ribbon-item">
            {t}
            <span className="ribbon-dot" />
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * FOOTER, PART 1: THE PITCH (cream).
 * "Seven builds in. The next one is yours." Two ribbons cross the section, one with his seven
 * projects and one with his stack, sliding opposite ways; scrolling makes them race and then
 * ease back. In the middle, one big round button: "Let's build it", ringed by a slowly turning
 * line of text. It leans toward a cursor that comes near and opens an email.
 * Off screen the ribbons stop; under reduced motion nothing moves.
 */
export function Pitch() {
  const root = useRef<HTMLElement>(null);
  const btn = useRef<HTMLAnchorElement>(null);
  const email = site.links.find((l) => l.label === "Email");

  useEffect(() => {
    const el = root.current!;
    const b = btn.current;
    if (prefersReducedMotion()) return;

    // The magnet: the button leans toward a nearby cursor, and springs back when it leaves.
    const onMove = (e: PointerEvent) => {
      if (!b || e.pointerType !== "mouse") return;
      const r = b.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / 320);
      b.style.translate = near ? `${(dx * near * 0.28).toFixed(1)}px ${(dy * near * 0.28).toFixed(1)}px` : "";
    };
    const onLeave = () => b && (b.style.translate = "");
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);

    // Scroll makes the ribbons race (their CSS animations' playback rate follows scroll speed).
    let anims: Animation[] = [];
    let raf = 0;
    let lastY = window.scrollY;
    let lastT = 0;
    let rate = 1;
    let pushed = 1;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = lastT ? Math.max(8, t - lastT) : 16;
      lastT = t;
      const v = Math.abs(window.scrollY - lastY) / dt; // px per ms
      lastY = window.scrollY;
      const target = 1 + Math.min(5, v * 2.2);
      rate += (target - rate) * (target > rate ? 0.35 : 0.04);
      if (Math.abs(rate - pushed) > 0.05) {
        pushed = rate;
        for (const a of anims) a.updatePlaybackRate(rate);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      el.toggleAttribute("data-live", entry.isIntersecting);
      cancelAnimationFrame(raf);
      raf = 0;
      if (!entry.isIntersecting) return;
      anims = el.getAnimations({ subtree: true }).filter((a) => (a as CSSAnimation).animationName === "ribbon");
      lastY = window.scrollY;
      lastT = 0;
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <section ref={root} data-ground="light" aria-labelledby="pitch-title" className="pitch relative -mt-10 overflow-hidden rounded-t-[40px] bg-cream text-ink">
      <h2 id="pitch-title" className="t-name relative z-[2] max-w-[16ch] px-[var(--gutter)] pt-[clamp(4rem,11svh,7rem)] text-[clamp(2.6rem,6.4vw,6rem)] leading-[0.9] tracking-[-0.05em]">
        Seven builds in. The next one is yours.
      </h2>

      <div className="relative h-[clamp(380px,40vw,560px)]">
        <Ribbon items={projects.map((p) => p.title)} dir={1} tone="pop" className="top-[30%] -rotate-[6deg]" />
        <Ribbon items={STACK} dir={-1} tone="ink" className="top-[44%] rotate-[5deg]" />

        {email?.href && (
          <a ref={btn} href={email.href} className="pitch-btn absolute z-[3] grid place-items-center">
            <svg aria-hidden="true" viewBox="0 0 200 200" className="pitch-ring absolute inset-[-14%] h-[128%] w-[128%]">
              <circle cx="100" cy="100" r="97" className="pitch-ring-disc" />
              <defs>
                <path id="pitch-circle" d="M100 100 m-84 0 a84 84 0 1 1 168 0 a84 84 0 1 1 -168 0" />
              </defs>
              <text>
                <textPath href="#pitch-circle" textLength="520">SEVEN BUILDS IN · THE NEXT ONE IS YOURS · </textPath>
              </text>
            </svg>
            <span className="pitch-face relative z-[1] grid size-full place-items-center rounded-full text-center">
              <span>
                <span className="t-name block text-[clamp(1.5rem,2.6vw,2.3rem)] leading-[0.92] tracking-[-0.04em]">
                  Let’s
                  <br />
                  build it
                </span>
                <span className="t-label mt-2 block text-[#FFB26B]">Email me ↗</span>
              </span>
            </span>
          </a>
        )}
      </div>
    </section>
  );
}
