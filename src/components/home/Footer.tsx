"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Pitch } from "./footer/Pitch";
import { AskRaya } from "./footer/AskRaya";
import { Signature } from "./footer/Signature";

/** Local time in Hyderabad. Ticks only while the footer is on screen. */
function useHydTime(ref: RefObject<HTMLElement | null>) {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
    const tick = () => setT(fmt.format(new Date()));
    let id = 0;
    const io = new IntersectionObserver(([entry]) => {
      window.clearInterval(id);
      id = 0;
      if (!entry.isIntersecting) return;
      tick();
      id = window.setInterval(tick, 15000);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, [ref]);
  return t;
}

/**
 * THE FOOTER (every page): one short story in three sections, each overlapping the last with
 * the site's rounded edge.
 *   1. The pitch (cream, footer/Pitch.tsx): "Seven builds in. The next one is yours." Ribbons of
 *      his projects and his stack race across; one big magnetic button opens an email.
 *   2. The conversation (ink, footer/AskRaya.tsx): "Don't read the footer. Ask it." RAYA answers
 *      questions about his work, with scripted replies from the site's own data.
 *   3. The signature (orange, footer/Signature.tsx): "See you around.", every link, and his name,
 *      enormous, running off the page, its letters jumping as the cursor passes.
 */
export function Footer() {
  const root = useRef<HTMLElement>(null);
  const time = useHydTime(root);
  return (
    <footer ref={root} id="site-footer" aria-labelledby="footer-title" className="relative z-[3]">
      <Pitch />
      <AskRaya time={time} />
      <Signature time={time} />
    </footer>
  );
}
