"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import { answer, CHIP_ORDER, GREETING, INTENTS, type Reply } from "./answers";

type Msg = { from: "me" | "raya"; text: string; cta?: Reply["cta"] };

/**
 * FOOTER, PART 2: ASK RAYA (ink).
 * "Don't read the footer. Ask it." A conversation with RAYA, his assistant: tap a question or
 * type one, and RAYA answers out loud (in text), its orb swelling and the waveform moving while
 * it "speaks". Replies are scripted from the site's own data (answers.ts) and say so; the real
 * RAYA runs on his Mac. A reply can carry one action: open a project, a page, or an email.
 * Reduced motion: replies appear whole, the orb and waveform stay still.
 */
export function AskRaya({ time }: { time: string | null }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "raya", ...GREETING }]);
  const [typed, setTyped] = useState(GREETING.text.length); // characters of the last reply shown
  const [asked, setAsked] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [heard, setHeard] = useState(""); // the latest whole reply, for screen readers
  const log = useRef<HTMLDivElement>(null);
  const timer = useRef(0);

  const last = msgs[msgs.length - 1];
  const speaking = last.from === "raya" && typed < last.text.length;

  // Type the newest reply out, a few characters a frame.
  useEffect(() => {
    if (last.from !== "raya" || typed >= last.text.length) return;
    timer.current = window.setTimeout(() => setTyped((n) => Math.min(last.text.length, n + 3)), 22);
    return () => window.clearTimeout(timer.current);
  }, [last, typed]);

  // Keep the newest line in view inside the chat (never scrolls the page).
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, typed]);

  const say = (question: string, reply: Reply, id?: string) => {
    setMsgs((m) => [...m, { from: "me", text: question }, { from: "raya", ...reply }]);
    setTyped(prefersReducedMotion() ? reply.text.length : 0);
    setHeard(reply.text);
    if (id) setAsked((a) => [...a, id]);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (!q || speaking) return;
    setDraft("");
    say(q, answer(q, time));
  };
  const chips = CHIP_ORDER.map((id) => INTENTS.find((i) => i.id === id)!).filter((i) => !asked.includes(i.id)).slice(0, 4);

  return (
    <section data-ground="dark" aria-labelledby="ask-title" className="ask relative -mt-10 overflow-hidden rounded-t-[40px] bg-ink px-[var(--gutter)] pb-[clamp(5rem,12svh,8rem)] pt-[clamp(4rem,11svh,7rem)] text-cream">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-stretch">
        <div className="relative flex flex-col">
          <p className="t-label text-[#FFB26B]">The end of the page</p>
          <h2 id="ask-title" className="t-name mt-5 text-[clamp(3rem,7vw,6.4rem)] leading-[0.88] tracking-[-0.05em]">
            Don’t read the footer. <span className="text-pop">Ask it.</span>
          </h2>
          <p className="mt-6 max-w-[34ch] text-[1.1rem] leading-relaxed text-cream/75">RAYA, my assistant, answers anything about my work, and can start an email to me for you.</p>

          {/* RAYA: the orb, its rings, and the waveform that moves while it speaks */}
          <div aria-hidden="true" className="ask-voice mt-auto flex items-center gap-8 pt-12" data-speaking={speaking || undefined}>
            <div className="ask-orb relative size-[clamp(130px,13vw,190px)] shrink-0">
              <span className="ask-ring" />
              <span className="ask-ring ask-ring--b" />
              <span className="ask-core" />
            </div>
            <div className="ask-bars flex h-16 items-center gap-1.5">
              {[0.35, 0.7, 1, 0.55, 0.85, 0.4, 0.75, 0.3, 0.6].map((h, i) => (
                <i key={i} style={{ ["--h" as string]: h, ["--d" as string]: `${i * 70}ms` }} />
              ))}
            </div>
          </div>
        </div>

        <div className="ask-chat flex min-h-[30rem] flex-col rounded-[28px] border border-cream/12 bg-[#1E1814] p-[clamp(1rem,2vw,1.75rem)]">
          <div ref={log} className="ask-log flex max-h-[24rem] flex-1 flex-col gap-3 overflow-y-auto pr-1">
            {msgs.map((m, i) => {
              const isLast = i === msgs.length - 1;
              const text = isLast && m.from === "raya" ? m.text.slice(0, typed) : m.text;
              const done = !isLast || !speaking;
              return m.from === "me" ? (
                <p key={i} className="max-w-[85%] self-end rounded-[20px] rounded-br-md bg-cream px-5 py-3 font-semibold text-ink">
                  {m.text}
                </p>
              ) : (
                <div key={i} className="max-w-[88%] rounded-[20px] rounded-bl-md bg-[#2A221C] px-5 py-3.5 leading-relaxed">
                  <span className="t-label mb-1 block text-[#FFB26B]">RAYA</span>
                  {text}
                  {!done && <span aria-hidden="true" className="ask-caret" />}
                  {done && m.cta && (
                    <span className="mt-3 block">
                      {m.cta.kind === "mail" ? (
                        <a href={m.cta.href} className="ask-cta">
                          {m.cta.label} ↗
                        </a>
                      ) : m.cta.kind === "project" ? (
                        <ProjectLink href={m.cta.href} className="ask-cta">
                          {m.cta.label} →
                        </ProjectLink>
                      ) : (
                        <PageLink href={m.cta.href} className="ask-cta">
                          {m.cta.label} →
                        </PageLink>
                      )}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <p className="sr-only" aria-live="polite">
            {heard}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {chips.map((c) => (
              <button key={c.id} type="button" disabled={speaking} onClick={() => say(c.ask, c.reply(time), c.id)} className="ask-chip">
                {c.ask}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="mt-4 flex items-center gap-2 rounded-full bg-[#120D0A] py-2 pl-5 pr-2">
            <label htmlFor="ask-input" className="sr-only">
              Ask RAYA about Suchindra
            </label>
            <input
              id="ask-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask RAYA about Suchindra…"
              autoComplete="off"
              maxLength={140}
              className="min-w-0 flex-1 bg-transparent py-2 text-[1rem] text-cream placeholder:text-cream/45 focus:outline-none"
            />
            <button type="submit" disabled={speaking || !draft.trim()} aria-label="Ask" className="grid size-11 shrink-0 place-items-center rounded-full bg-pop font-bold text-ink transition-opacity disabled:opacity-50">
              ↑
            </button>
          </form>
          <p className="t-label mt-3 text-cream/45">Scripted replies in RAYA’s voice · the real RAYA runs on my Mac</p>
        </div>
      </div>
    </section>
  );
}
