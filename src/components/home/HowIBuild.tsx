"use client";

import { useRef, type CSSProperties } from "react";
import { gsap, MOTION, useGSAP } from "@/lib/gsap";
import { site } from "@/content/site";

const STEPS = [
  { k: "Idea", t: "Start from a problem worth solving, and who it’s for." },
  { k: "Think", t: "Decide what must work, and what must never break." },
  { k: "Build", t: "Architecture first, then the parts: interface, server, data, hardware." },
  { k: "Collaborate", t: "AI tools implement modules against my specs. I review every change." },
  { k: "Refine", t: "Test, measure, fix, until it holds up." },
  { k: "Realise", t: "Ship it, verify it end to end, and write down what isn’t done yet." },
];

/**
 * Six words on one line of light, and a point of light that travels it as you scroll.
 *   wide     one screen, no pin: only the line and its spark move, the steps stay put.
 *   phones   the screen holds (CSS sticky, .how-pin in globals.css) while the six words glide past
 *            sideways in giant type, pausing on each; the word you're on fills in cream.
 *   reduced motion, no JS: the plain list.
 */
export function HowIBuild() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const $ = <T extends HTMLElement>(q: string) => root.current!.querySelector<T>(q)!;
      const track = $("[data-track]");
      const mm = gsap.matchMedia();
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        const st = { trigger: root.current, start: "top 75%", end: "bottom 60%", scrub: MOTION.scrub };
        gsap.fromTo("[data-line]", { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: st });
        // The spark rides the line by transform (no layout work per frame), measured again on resize.
        gsap.fromTo("[data-spark]", { x: 0 }, { x: () => track.offsetWidth, ease: "none", scrollTrigger: { ...st, invalidateOnRefresh: true } });
      });
      mm.add("(max-width: 767px) and (min-height: 560px) and (orientation: portrait) and (prefers-reduced-motion: no-preference)", () => {
        const list = $("[data-steps]");
        const items = gsap.utils.toArray<HTMLElement>("[data-step]", root.current);
        const last = items.length - 1;
        let on = -1;
        const light = (i: number) => {
          if (i === on) return;
          items[on]?.removeAttribute("data-on");
          items[i].setAttribute("data-on", "");
          on = i;
        };
        light(0);
        const tl = gsap.timeline({
          defaults: { duration: 1, ease: "power2.inOut" }, // eased per step, so each word gets a pause
          scrollTrigger: { trigger: $("[data-pin]"), start: "top top", end: "bottom bottom", scrub: MOTION.scrub, invalidateOnRefresh: true },
          onUpdate: () => light(Math.round(tl.progress() * last)),
        });
        for (let i = 1; i <= last; i++) {
          tl.to(list, { x: () => -items[i].offsetLeft + items[0].offsetLeft }, i - 1)
            .to("[data-spark]", { x: () => (track.offsetWidth * i) / last }, i - 1)
            .fromTo("[data-line]", { scaleX: (i - 1) / last }, { scaleX: i / last, immediateRender: i === 1 }, i - 1);
        }
        return () => items.forEach((el) => el.removeAttribute("data-on"));
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} data-ground="light" aria-labelledby="how-title" className="curtain sheet-m section bg-pop py-[clamp(6rem,16svh,10rem)] text-ink">
      <div data-pin className="how-pin">
        <div className="how-stage">
          <p className="t-label text-ink/90">How I build</p>
          <h2 id="how-title" className="t-name mt-6 max-w-[18ch] text-[clamp(2.4rem,5vw,4.6rem)] leading-[0.98] tracking-[-0.04em]">
            I direct the process. AI is a <span className="text-cream">powerful partner</span> in it.
          </h2>
          <div data-track className="how-line relative mt-16 hidden md:block" aria-hidden="true">
            <div data-line className="h-px origin-left bg-gradient-to-r from-ink/40 via-ink/70 to-ink max-md:h-[3px] max-md:rounded-full max-md:bg-ink" />
            <span data-spark className="absolute left-0 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-cream max-md:size-4" />
          </div>
          <ol data-steps className="how-steps mt-8 grid gap-8 md:grid-cols-6 md:gap-6">
            {STEPS.map((s, i) => (
              <li key={s.k} data-step style={{ "--len": s.k.length } as CSSProperties} className="border-t border-ink/20 pt-5 md:border-0 md:pt-0">
                <p className="t-label text-ink/90">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-2 text-[1.6rem] font-bold tracking-[-0.03em]">{s.k}</h3>
                <p className="t-body mt-2 text-[0.95rem] text-ink/80">{s.t}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="mt-16 flex flex-wrap items-baseline gap-x-8 gap-y-3">
        <span className="t-label text-ink/90">Tools I direct</span>
        {site.aiTools.map((t, i) => (
          <span key={t} className="land-sticker sticker text-[clamp(1rem,1.4vw,1.2rem)]" style={{ rotate: `${[-3, 2, -2, 3][i % 4]}deg` }}>
            {t}
          </span>
        ))}
      </div>
    </section>
  );
}
