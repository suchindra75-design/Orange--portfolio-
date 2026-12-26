"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/hooks";
import { site } from "@/content/site";
import type { ProjectSlug } from "@/content/projects";
import { hangCable, type Cable } from "./hello/cable";

/** Each step borrows one of his own objects off the bench as the thing the current switches on. */
const STEPS: { k: string; t: string; pic: ProjectSlug }[] = [
  { k: "Idea", t: "Start from a problem worth solving, and who it’s for.", pic: "ev-charging-stations" },
  { k: "Think", t: "Decide what must work, and what must never break.", pic: "infinos-website" },
  { k: "Build", t: "Architecture first, then the parts: interface, server, data, hardware.", pic: "esp32-home-automation" },
  { k: "Collaborate", t: "AI tools implement modules against my specs. I review every change.", pic: "raya-assistant" },
  { k: "Refine", t: "Test, measure, fix, until it holds up.", pic: "brain-matrix" },
  { k: "Realise", t: "Ship it, verify it end to end, and write down what isn’t done yet.", pic: "simplein-school" },
];

/**
 * HOW I BUILD: A CIRCUIT YOU CLOSE. The section arrives with the power off: six dark objects on a
 * dead wire, and a plug swinging on its cable. Drag the plug into the socket (or click it, or press
 * Enter on it) and the room floods orange, current runs down the wire and each step lights in turn.
 * Pull it out and the lights go off. If nobody touches it for a few seconds it plugs itself in, so
 * no one leaves without seeing it. Everything is readable with the power off.
 */
export function HowIBuild() {
  const root = useRef<HTMLElement>(null);
  const cable = useRef<Cable | null>(null);
  const alone = useRef(-9999); // when it last plugged itself in
  const [on, setOn] = useState(false);

  // The wire from the socket to the six steps, drawn from where things really are.
  useEffect(() => {
    const el = root.current!;
    const $ = <T extends Element>(q: string) => el.querySelector<T>(q)!;
    const wires = Array.from(el.querySelectorAll<SVGPathElement>("[data-wire]"));
    const lay = () => {
      const o = el.getBoundingClientRect();
      const at = (q: Element) => {
        const r = q.getBoundingClientRect();
        return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
      };
      const s = at($("[data-socket]"));
      const nodes = Array.from(el.querySelectorAll("[data-node]")).map(at);
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const c = (n: typeof first) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
      const y0 = s.y + s.h / 2;
      const a = c(first);
      const z = c(last);
      const across = Math.abs(z.y - a.y) < 4;
      const x1 = across ? s.x - 34 : a.x;
      const r = 22;
      const d = across
        ? `M${s.x + 6} ${y0}H${x1 + r}Q${x1} ${y0} ${x1} ${y0 + r}V${a.y - r}Q${x1} ${a.y} ${x1 + r} ${a.y}H${z.x}`
        : `M${s.x + 6} ${y0}H${x1 + r}Q${x1} ${y0} ${x1} ${y0 + r}V${z.y}`;
      wires.forEach((w) => w.setAttribute("d", d));
      el.style.setProperty("--sx", `${s.x + s.w / 2}px`);
      el.style.setProperty("--sy", `${y0}px`);
      // The orange spreads at one speed, and every piece of text turns dark as the edge reaches it.
      const sx = s.x + s.w / 2;
      const far = Math.hypot(Math.max(sx, o.width - sx), Math.max(y0, o.height - y0));
      el.style.setProperty("--far", `${Math.ceil(far)}px`);
      el.querySelectorAll<HTMLElement>("[data-ink]").forEach((t) => {
        const r = at(t);
        t.style.setProperty("--at", Math.min(1, Math.hypot(r.x + Math.min(r.w, 260) / 2 - sx, r.y + r.h / 2 - y0) / far).toFixed(3));
      });
    };
    lay();
    const ro = new ResizeObserver(lay);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current!;
    let wait = 0;
    let touched = false;
    const c = hangCable(el, {
      still: prefersReducedMotion(),
      onPlug: setOn,
      onTouch: () => {
        touched = true;
        window.clearTimeout(wait);
      },
    });
    cable.current = c;
    const seen = new IntersectionObserver(([e]) => c.run(e.isIntersecting));
    seen.observe(el);
    const steps = new IntersectionObserver(
      ([e]) => {
        window.clearTimeout(wait);
        if (touched) return;
        const self = () => {
          alone.current = performance.now();
          c.plug(true);
        };
        if (e.isIntersecting) wait = window.setTimeout(self, 2200);
        // Scrolled past without a touch: the steps below still light up as they are read.
        else if (e.boundingClientRect.top < 0) self();
      },
      { rootMargin: "0px 0px -35% 0px" },
    );
    steps.observe(el.querySelector("[data-socket]")!);
    return () => {
      window.clearTimeout(wait);
      seen.disconnect();
      steps.disconnect();
      c.dispose();
    };
  }, []);

  // The nav bar re-reads the ground under it when the lights change.
  useEffect(() => void window.dispatchEvent(new Event("nav:ground")), [on]);

  // Power: the current runs down the wire, and each step lights as it passes.
  useGSAP(
    () => {
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]", root.current);
      const live = root.current!.querySelector<SVGPathElement>("[data-live-wire]")!;
      const light = (n: number) => steps.forEach((s, i) => s.toggleAttribute("data-lit", i < n));
      if (!on) {
        light(0);
        gsap.set(live, { strokeDashoffset: 1 });
        return;
      }
      if (prefersReducedMotion()) {
        light(steps.length);
        gsap.set(live, { strokeDashoffset: 0 });
        return;
      }
      const run = { k: 0 };
      const total = live.getTotalLength();
      const box = root.current!.getBoundingClientRect();
      // How far along the wire each step's node is, measured once per run.
      const marks = steps.map((s) => {
        const r = s.querySelector("[data-node]")!.getBoundingClientRect();
        const x = r.left - box.left + r.width / 2;
        const y = r.top - box.top + r.height / 2;
        let best = 1;
        let near = Infinity;
        for (let i = 0; i <= 160; i++) {
          const q = live.getPointAtLength((total * i) / 160);
          const d = Math.hypot(q.x - x, q.y - y);
          if (d < near) {
            near = d;
            best = i / 160;
          }
        }
        return best;
      });
      gsap.to(run, {
        k: 1,
        duration: 2.4,
        delay: 0.15,
        ease: "power1.inOut",
        onUpdate: () => {
          live.style.strokeDashoffset = String(1 - run.k);
          light(marks.filter((m) => m <= run.k + 0.004).length);
        },
      });
    },
    { scope: root, dependencies: [on], revertOnUpdate: true },
  );

  return (
    <section ref={root} data-ground={on ? "light" : "dark"} data-on={on || undefined} aria-labelledby="how-title" className="sheet-m power">
      <div aria-hidden="true" className="power-flood" />
      <svg aria-hidden="true" className="power-wires">
        <path data-wire className="power-dead" />
        <path data-wire data-live-wire pathLength={1} className="power-live" />
        <path data-wire className="power-pulse" />
      </svg>
      <div className="section relative">
        <h2 data-ink id="how-title" className="t-name max-w-[18ch] text-[clamp(2.4rem,5vw,4.6rem)] leading-[0.98] tracking-[-0.04em]">
          I direct the process. AI is a powerful partner in it.
        </h2>
        <div className="power-rig" data-rig>
          <span data-socket aria-hidden="true" className="power-socket">
            <i />
            <i />
          </span>
          <p data-ink className="power-hint">{on ? "Pull it out to switch off" : "Plug it in"}</p>
        </div>
        <ol className="power-steps">
          {STEPS.map((s) => (
            <li key={s.k} data-step className="power-step">
              <span data-node aria-hidden="true" className="power-node" />
              <Image src={`/bench/${s.pic}.webp`} alt="" width={1000} height={760} sizes="(min-width: 768px) 17vw, 42vw" />
              <div data-ink>
                <h3>{s.k}</h3>
                <p>{s.t}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3">
          <span data-ink className="text-[1.05rem] font-semibold">Tools I direct</span>
          {site.aiTools.map((t, i) => (
            <span key={t} className="land-sticker sticker text-[clamp(1rem,1.4vw,1.2rem)]" style={{ rotate: `${[-3, 2, -2, 3][i % 4]}deg` }}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <svg aria-hidden="true" className="power-cable">
        <path data-cable className="power-cable-edge" />
        <path data-cable className="power-cable-core" />
      </svg>
      <button type="button" data-plug aria-pressed={on} aria-label="Power for the six steps" className="power-plug" onClick={() => (performance.now() - alone.current < 1400 ? cable.current?.plug(true) : cable.current?.toggle())}>
        <i />
        <i />
      </button>
    </section>
  );
}
