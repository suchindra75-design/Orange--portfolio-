"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { site } from "@/content/site";
import { crispDpr } from "@/lib/crisp";
import { prefersReducedMotion } from "@/lib/hooks";
import { createFlaps } from "./flaps";

const plain = (s: string) => s.replace(/\u00a0/g, " ").replace(/\s*–\s*/g, "-");
const ROWS = [
  { name: "EV stations", what: "Final-year project", when: "Now" },
  ...site.previous.map((p) => ({ name: p.company.replace(/ SOLUTIONS$/, ""), what: p.role, when: plain(p.period) })),
  { name: site.education.schoolShort.split(",")[0], what: site.education.short, when: plain(site.education.years) },
];
const email = site.links.find((l) => l.label === "Email")!;

/**
 * THE BOARD: his story so far on a split-flap display that rattles into place as it arrives. The
 * last line is the visitor's: type a name and it flips up as the next project, with an email ready
 * to send. The name stays in this browser; nothing is sent until they send the email themselves.
 */
export function Board() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flaps = useRef<ReturnType<typeof createFlaps> | null>(null);
  const [on, setOn] = useState(false);
  const [name, setName] = useState("");
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setOn(true), io.disconnect()), { threshold: 0.3 });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);
  const who = name.trim();
  const rows = useMemo(() => [...ROWS, { name: who || "Your name", what: "The next project", when: who ? "Boarding" : "Soon" }], [who]);
  useEffect(() => {
    const cv = canvas.current!;
    const f = (flaps.current = createFlaps(cv, prefersReducedMotion(), (w, h) => crispDpr(w, h, 2_000_000)));
    f.resize();
    const face = getComputedStyle(cv).fontFamily;
    f.setFont(face);
    document.fonts.load(`700 20px ${face}`).then(() => flaps.current?.setFont(face), () => {});
    const ro = new ResizeObserver(() => f.resize());
    ro.observe(cv.parentElement!);
    return () => {
      ro.disconnect();
      f.dispose();
      flaps.current = null;
    };
  }, []);
  useEffect(() => {
    flaps.current?.show(
      rows.map((r, i) => ({
        hot: i === rows.length - 1,
        groups: [
          { text: r.name, size: 12, tone: "name" },
          { text: r.what, size: 18, tone: "plain" },
          { text: r.when, size: 12, tone: "when" },
        ],
      })),
      on,
    );
  }, [rows, on]);
  return (
    <div ref={root} className="board">
      <h3 className="hello-title">The journey so far</h3>
      <ul className="sr-only">
        {rows.map((r, i) => (
          <li key={i}>{`${r.name}, ${r.what}, ${r.when}`}</li>
        ))}
      </ul>
      <div className="board-rows">
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className="board-you">
        <label htmlFor="board-name">Put your name on the board</label>
        <input id="board-name" value={name} onChange={(e) => setName(e.target.value.replace(/[^\p{L}\p{N} .'&-]/gu, ""))} maxLength={12} placeholder="Your name" autoComplete="off" spellCheck={false} />
        {who && (
          <a href={`${email.href}?subject=${encodeURIComponent(`The next project, with ${who}`)}`} className="pill-ink t-label">
            Email me about it
          </a>
        )}
      </div>
    </div>
  );
}
