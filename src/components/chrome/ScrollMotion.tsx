"use client";

import { usePathname } from "next/navigation";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * The phone motion of globals.css ("Phones, alive") for browsers without CSS scroll timelines
 * (Safari before iOS 26, Firefox): the same moves, driven by ScrollTrigger. Browsers that have
 * them never run this.
 */
export function ScrollMotion() {
  const pathname = usePathname();
  useGSAP(
    () => {
      if (CSS.supports("animation-timeline: view()")) return;
      const mm = gsap.matchMedia();
      // One beat after the page's own effects, so their pins and splits are measured first.
      const t = window.setTimeout(() => {
        mm.add("(max-width: 767px) and (min-height: 560px) and (orientation: portrait) and (prefers-reduced-motion: no-preference)", () => {
          const all = (q: string) => gsap.utils.toArray<HTMLElement>(q);
          const enter = (el: Element, end = "top 76%") => ({ trigger: el, start: "top bottom", end, scrub: true });
          all(".curtain").forEach((el) => gsap.to(el, { y: () => innerHeight * 0.24, ease: "none", scrollTrigger: { trigger: el, start: "bottom bottom", end: "bottom top", scrub: true } }));
          all(".deck").forEach((deck) => {
            const cards = Array.from(deck.querySelectorAll<HTMLElement>(":scope > li > a"));
            cards.forEach((card, i) => gsap.to(card, { scale: 1 - (cards.length - 1 - i) * 0.028, ease: "none", scrollTrigger: { trigger: deck, start: `${(i / cards.length) * 100}% top`, end: "bottom top", scrub: true } }));
          });
          all(".land, .project .chunky-w:not(.spin-note), .spin li > .t-name").forEach((el) => gsap.from(el, { y: 72, ease: "power2.out", scrollTrigger: enter(el) }));
          all(".land-sticker").forEach((el) => gsap.from(el, { scale: 0.55, rotation: -14, ease: "none", scrollTrigger: enter(el, "top 84%") }));
          all(".project figure img").forEach((el) => gsap.from(el, { scale: 1.14, ease: "none", scrollTrigger: enter(el.parentElement!, "top 40%") }));
          all(".hl").forEach((el) => gsap.from(el, { clipPath: "inset(0 100% 0 0)", duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 78%", once: true } }));
          ScrollTrigger.refresh();
        });
      }, 350);
      return () => {
        window.clearTimeout(t);
        mm.revert();
      };
    },
    { dependencies: [pathname], revertOnUpdate: true },
  );
  return null;
}
