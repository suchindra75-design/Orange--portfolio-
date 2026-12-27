"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/hooks";
import { webglCapable } from "@/lib/capable";
import { breathe } from "@/lib/idle";
import { CHIP_ORDER, GREETING, INTENTS } from "../footer/answers";

const VoiceOrb = dynamic(() => import("@/components/motion/voice-orb").then((m) => m.VoiceOrb), { ssr: false });
const ORB = ["#ee5418", "#ffd9a0", "#5a1408"] as const;
const ASK = CHIP_ORDER.filter((id) => ["build", "raya", "stack", "now"].includes(id)).map((id) => INTENTS.find((i) => i.id === id)!);

/**
 * RAYA, small: tap a question and the orb swells while the answer types out. The same scripted
 * replies as the footer's chat (answers.ts). The orb is fetched only when the tile comes near.
 */
export function RayaTile() {
  const root = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [text, setText] = useState(GREETING.text);
  const [typed, setTyped] = useState(GREETING.text.length);
  const speaking = typed < text.length;

  useEffect(() => {
    // Set up in a quiet moment, never while the board above is rattling into place.
    let here = false;
    const io = new IntersectionObserver(([e]) => {
      here = e.isIntersecting;
      if (!here) setNear(false);
      else void breathe(1500).then(() => here && webglCapable().ok && setNear(true));
    }, { rootMargin: "60% 0px" });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!speaking) return;
    const t = window.setTimeout(() => setTyped((n) => Math.min(text.length, n + 3)), 26);
    return () => window.clearTimeout(t);
  }, [speaking, typed, text]);

  const ask = (id: string) => {
    const reply = INTENTS.find((i) => i.id === id)!.reply(null).text;
    setAsked(id);
    setText(reply);
    setTyped(prefersReducedMotion() ? reply.length : 0);
    window.setTimeout(() => ScrollTrigger.refresh(), 80);
  };

  return (
    <div ref={root} className="hello-tile bg-graphite text-cream lg:col-span-8">
      <div className="hello-raya">
        <div className="hello-orb" aria-hidden="true">
          {near && <VoiceOrb colors={ORB} activity={speaking ? 0.35 + 0.4 * Math.abs(Math.sin(typed * 0.21)) : 0.06} className="w-full" />}
        </div>
        <h3 className="hello-title self-end sm:self-auto">RAYA, my voice assistant</h3>
          {/* The whole reply is laid out from the start (unseen), so the tile changes height once, on the tap. */}
          <p className="hello-says relative text-cream/85">
            <span aria-hidden="true">
              {text.slice(0, typed)}
              {speaking && <span className="ask-caret" />}
              <span className="opacity-0">{text.slice(typed)}</span>
            </span>
            <span className="sr-only" aria-live="polite">
              {asked ? text : ""}
            </span>
          </p>
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        {ASK.map((i) => (
          <button key={i.id} type="button" onClick={() => ask(i.id)} aria-pressed={asked === i.id} className="ask-chip min-h-11">
            {i.ask}
          </button>
        ))}
      </div>
      <p className="mt-4 text-[0.85rem] text-cream/60">Scripted replies here. The real RAYA runs on my Mac.</p>
    </div>
  );
}
