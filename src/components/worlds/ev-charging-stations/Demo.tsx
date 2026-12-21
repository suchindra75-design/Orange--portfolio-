"use client";

import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/project/ProjectPage";
import { useReducedMotion } from "@/lib/hooks";
import type { WorldProps } from "../types";

/**
 * THE DEMO: the planned energy sharing between Station A and Station B, simulated in the
 * browser. The rules are the ones in the Part 1 report (section 3.8): a station below the
 * request level (30%) asks its neighbour over ESP-NOW; the neighbour gives only above the donor
 * level (70%), after checking itself; power moves through a current-limited DC-DC link with
 * conversion losses (85% in the report's example); the transfer ends at the receiver's target,
 * at the donor's reserve, if the link is lost, or on a fault. The target (50%) and the reserve
 * (60%) are this demo's own example values, and the whole section is badged as a simulation.
 *
 * It runs only while on screen. Under reduced motion the flow dots don't move; the numbers
 * still change, because they are the demonstration.
 */

const REQUEST = 30;
const DONOR = 70;
const TARGET = 50;
const RESERVE = 60;
const EFF = 0.85;
const TICK = 100;

type Mode = "idle" | "request" | "sharing" | "stopped" | "refused";

const STEPS = [
  "B drops below 30% and asks A over ESP-NOW",
  "A checks it is above 70%, cool and BMS-clear",
  "Both confirm the converter and the link",
  "The protected DC-DC link turns on",
  "Both keep measuring while power flows",
  "It stops at the target, the reserve, a lost link or a fault",
];

const stepOf = (m: Mode, t: number) => (m === "request" ? (t < 6 ? 0 : t < 11 ? 1 : 2) : m === "sharing" ? (t < 4 ? 3 : 4) : m === "stopped" || m === "refused" ? 5 : -1);

export function Demo({ n }: WorldProps) {
  const root = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [a, setA] = useState(85);
  const [b, setB] = useState(42);
  const [clouds, setClouds] = useState(true);
  const [link, setLink] = useState(true);
  const [mode, setMode] = useState<Mode>("idle");
  const [t, setT] = useState(0);
  const [log, setLog] = useState<string[]>(["Station B is under clouds: its panel gives nothing, its load keeps drawing."]);
  const [running, setRunning] = useState(false);
  const s = useRef({ a: 85, b: 42, clouds: true, link: true, mode: "idle" as Mode, t: 0 });

  const say = (line: string) => setLog((l) => [line, ...l].slice(0, 5));

  // Run only while the section is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const st = s.current;
      // Sources and loads, per tick: A has sun and wind; B only when the clouds clear.
      st.a = Math.min(100, st.a + 0.3 - 0.25);
      st.b = Math.max(0, Math.min(100, st.b + (st.clouds ? 0 : 0.3) - 0.25));
      st.t += 1;
      if (st.mode === "idle" || st.mode === "stopped" || st.mode === "refused") {
        if (st.b < REQUEST && (st.mode === "idle" || st.t > 30)) {
          st.mode = "request";
          st.t = 0;
          say(st.link ? `B → A over ESP-NOW: request (B at ${Math.round(st.b)}%)` : "B can’t reach A: the ESP-NOW link is down, so no sharing.");
          if (!st.link) st.mode = "refused";
        }
      } else if (st.mode === "request") {
        if (!st.link) {
          st.mode = "stopped";
          st.t = 0;
          say("Link lost before the transfer began: nothing switches on.");
        } else if (st.t >= 16) {
          if (st.a > DONOR) {
            st.mode = "sharing";
            st.t = 0;
            say(`A → B: acknowledged. A at ${Math.round(st.a)}%, temperature and BMS clear. Link on.`);
          } else {
            st.mode = "refused";
            st.t = 0;
            say(`A → B: declined. A is at ${Math.round(st.a)}%, not above 70%.`);
          }
        }
      } else if (st.mode === "sharing") {
        st.a -= 0.5;
        st.b += 0.5 * EFF;
        const end = !st.link ? "The ESP-NOW link dropped: the transfer stops safely." : st.b >= TARGET ? `B reached its ${TARGET}% target. Link off.` : st.a <= RESERVE ? `A reached its ${RESERVE}% reserve. Link off.` : null;
        if (end) {
          st.mode = "stopped";
          st.t = 0;
          say(end);
        }
      }
      setA(st.a);
      setB(st.b);
      setMode(st.mode);
      setT(st.t);
    }, TICK);
    return () => clearInterval(id);
  }, [running]);

  const toggleClouds = () => {
    s.current.clouds = !s.current.clouds;
    setClouds(s.current.clouds);
    say(s.current.clouds ? "Clouds over Station B: its panel stops." : "Sun on Station B again: its panel charges the pack.");
  };
  const toggleLink = () => {
    s.current.link = !s.current.link;
    setLink(s.current.link);
    say(s.current.link ? "ESP-NOW link back." : "ESP-NOW link cut.");
  };
  const reset = () => {
    Object.assign(s.current, { a: 85, b: 42, clouds: true, link: true, mode: "idle", t: 0 });
    setA(85);
    setB(42);
    setClouds(true);
    setLink(true);
    setMode("idle");
    setLog(["Reset. Station B is under clouds again."]);
  };

  const sharing = mode === "sharing";
  const active = stepOf(mode, t);
  const label = (x: "a" | "b") =>
    sharing ? (x === "a" ? "Donor → B" : "Receiving ← A") : mode === "request" ? (x === "a" ? "Checking" : "Requesting") : x === "b" && b < REQUEST ? "Low" : "Running";

  return (
    <section ref={root} id="demo" data-ground="dark" aria-labelledby="demo-title" className="section pb-[clamp(5rem,12svh,9rem)]">
      <Label n={n?.[0] ?? "·"}>The demo</Label>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
        <h2 id="demo-title" className="t-display max-w-[14ch]">
          When one runs low, the other <span className="t-italic text-[var(--w-accent)]">helps.</span>
        </h2>
        <span className="sim max-w-full !whitespace-normal leading-snug">Simulation · the planned logic, example thresholds, no hardware</span>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* The two stations and the link between them */}
        <div className="chunky-w relative grid grid-cols-[1fr_auto_1fr] items-stretch gap-3 p-5 md:gap-6 md:p-8">
          {(["a", "b"] as const).map((x, i) => {
            const v = x === "a" ? a : b;
            const col = x === "a" ? "var(--w-accent2)" : "var(--w-accent)";
            const station = (
              <div key={x} className="flex flex-col">
                <p className="t-label text-[var(--w-muted)]">Station {x.toUpperCase()}</p>
                <p className="mt-2 font-sans text-[clamp(2.6rem,6vw,4.4rem)] font-bold leading-none tracking-[-0.04em] tabular-nums" style={{ color: col }}>
                  {Math.round(v)}%
                </p>
                <p className="t-label mt-2">{label(x)}</p>
                <div className="relative mt-5 h-40 w-14 self-start rounded-[12px] border-2 border-[var(--w-ink)] p-1 md:h-52 md:w-16" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)} aria-label={`Station ${x.toUpperCase()} state of charge`}>
                  <span aria-hidden="true" className="absolute -top-2 left-1/2 h-1.5 w-5 -translate-x-1/2 rounded-t bg-[var(--w-ink)]" />
                  <div className="relative h-full w-full overflow-hidden rounded-[7px] bg-[var(--w-ink)]/10">
                    <div className="absolute inset-x-0 bottom-0 rounded-[6px] transition-[height] duration-100 ease-linear" style={{ height: `${v}%`, background: col }} />
                    {x === "b" && <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-[var(--w-ink)]/60" style={{ bottom: `${REQUEST}%` }} />}
                    {x === "a" && <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-[var(--w-ink)]/60" style={{ bottom: `${DONOR}%` }} />}
                  </div>
                </div>
                <p className="t-label mt-3 text-[var(--w-muted)]">{x === "a" ? "Gives above 70%" : "Asks below 30%"}</p>
                <p className="t-label mt-1 text-[var(--w-muted)]">{x === "a" ? "Sun + wind" : clouds ? "Clouds: panel idle" : "Sun"}</p>
              </div>
            );
            return i === 0 ? (
              station
            ) : (
              <div key="b-wrap" className="contents">
                <div aria-hidden="true" className="flex w-10 flex-col items-center justify-center gap-3 md:w-24">
                  <span className={`t-label text-center ${link ? "text-[var(--w-accent2)]" : "text-[var(--w-muted)] line-through"}`}>ESP-NOW</span>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--w-ink)]/12">
                    {sharing && <div className={`ev-flow absolute inset-0 ${reduced ? "" : "ev-flow-run"}`} />}
                  </div>
                  <span className="t-label text-center text-[var(--w-muted)]">DC-DC</span>
                </div>
                {station}
              </div>
            );
          })}
        </div>

        {/* The rules, the messages and the controls */}
        <div className="grid content-start gap-5">
          <ol className="chunky-w grid gap-2 p-6 md:p-7">
            {STEPS.map((step, i) => (
              <li key={step} className={`grid grid-cols-[2rem_1fr] gap-2 text-[0.95rem] leading-snug transition-opacity duration-300 ${active === i ? "opacity-100" : "opacity-45"}`}>
                <span className="t-label pt-0.5" style={{ color: active === i ? "var(--w-accent)" : undefined }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn" aria-pressed={clouds} onClick={toggleClouds} style={{ background: "var(--w-accent)", color: "#120A0F" }}>
              {clouds ? "Clear the clouds" : "Clouds over B"}
            </button>
            <button type="button" className="btn btn-ghost" aria-pressed={!link} onClick={toggleLink}>
              {link ? "Cut the ESP-NOW link" : "Restore the link"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Reset
            </button>
          </div>
          <ul aria-live="polite" className="grid gap-2 font-mono text-[0.8rem] leading-snug">
            {log.map((line, i) => (
              <li key={`${line}-${i}`} className={i === 0 ? "text-[var(--w-ink)]" : "text-[var(--w-muted)]"}>
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="t-label mt-6 max-w-[60rem] text-[var(--w-muted)]">
        Request at 30% and donate above 70% are the report’s example levels. The 50% target, the 60% reserve and the speed are this demo’s. Real thresholds and currents are set from the cell datasheets in Part 2.
      </p>
    </section>
  );
}
