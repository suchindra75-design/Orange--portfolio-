"use client";

import { useEffect, type RefObject } from "react";
import { gsap } from "@/lib/gsap";
import { bench } from "@/lib/bench";
import { prefersReducedMotion } from "@/lib/hooks";

/**
 * THE HERO UNDER A THUMB (touch screens).
 *   - Pick a sticker up, throw it: it keeps the flick's speed for a moment, then springs home.
 *     He watches it while you hold it.
 *   - On arrival he looks at each sticker in turn, then back at you (real frames only, fetched
 *     once the page is idle; skipped on Save-Data or a slow connection, or once you scroll).
 * Uses the CSS `translate` property: the crane moves the stickers with `transform`, so they never fight.
 */
export function useStickerPlay(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion() || !window.matchMedia("(hover: none)").matches) return;
    const stickers = Array.from(el.querySelectorAll<HTMLElement>("[data-sticker]"));
    const off = new AbortController();
    const { signal } = off;
    const look = (s: HTMLElement | null) => {
      const r = s?.getBoundingClientRect();
      bench.set({ look: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null });
    };

    // --- the arrival glance
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const timers: number[] = [];
    const stop = () => {
      if (!timers.length) return;
      timers.splice(0).forEach(clearTimeout);
      look(null);
    };
    if (!net?.saveData && (net?.effectiveType ?? "4g") === "4g" && window.scrollY < 10) {
      const order = [stickers[1], stickers[0], stickers[2]].filter(Boolean);
      order.forEach((s, i) => timers.push(window.setTimeout(() => look(s), 2200 + i * 950)));
      timers.push(window.setTimeout(stop, 2200 + order.length * 950));
      window.addEventListener("scroll", () => window.scrollY > 24 && stop(), { passive: true, signal });
      el.addEventListener("pointerdown", stop, { passive: true, signal });
    }

    // --- pick up and throw
    const kills: (() => void)[] = [];
    for (const s of stickers) {
      const at = { x: 0, y: 0 };
      let grab: { id: number; x: number; y: number; ox: number; oy: number } | null = null;
      let v = { x: 0, y: 0, t: 0, px: 0, py: 0 };
      const put = () => {
        s.style.translate = at.x || at.y ? `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px` : "";
        bench.requestRender(); // the 3D sticker follows this one, right to its resting place
      };
      const down = (e: PointerEvent) => {
        gsap.killTweensOf(at);
        grab = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: at.x, oy: at.y };
        v = { x: 0, y: 0, t: e.timeStamp, px: e.clientX, py: e.clientY };
        s.setPointerCapture(e.pointerId);
        s.dataset.held = "";
      };
      const move = (e: PointerEvent) => {
        if (!grab || e.pointerId !== grab.id) return;
        at.x = grab.ox + e.clientX - grab.x;
        at.y = grab.oy + e.clientY - grab.y;
        const dt = Math.max(1, e.timeStamp - v.t);
        v = { x: 0.7 * ((e.clientX - v.px) / dt) + 0.3 * v.x, y: 0.7 * ((e.clientY - v.py) / dt) + 0.3 * v.y, t: e.timeStamp, px: e.clientX, py: e.clientY };
        put();
        look(s);
      };
      const up = (e: PointerEvent) => {
        if (!grab || e.pointerId !== grab.id) return;
        grab = null;
        delete s.dataset.held;
        s.style.transition = "none"; // the spring is GSAP's from here
        const cap = gsap.utils.clamp(-220, 220);
        gsap
          .timeline({
            onUpdate: put,
            onComplete: () => {
              s.style.transition = "";
              at.x = at.y = 0;
              put();
            },
          })
          .to(at, { x: at.x + cap(v.x * 130), y: at.y + cap(v.y * 130), duration: 0.28, ease: "power3.out" })
          .to(at, { x: 0, y: 0, duration: 1.1, ease: "elastic.out(1, 0.45)" });
        look(null);
      };
      s.addEventListener("pointerdown", down, { signal });
      s.addEventListener("pointermove", move, { signal });
      s.addEventListener("pointerup", up, { signal });
      s.addEventListener("pointercancel", up, { signal });
      kills.push(() => gsap.killTweensOf(at));
    }
    return () => {
      off.abort();
      stop();
      kills.forEach((k) => k());
    };
  }, [root]);
}
