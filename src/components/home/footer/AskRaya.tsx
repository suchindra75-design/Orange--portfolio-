"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import { answer, CHIP_ORDER, GREETING, INTENTS, type Reply } from "./answers";

type Msg = { from: "me" | "raya"; text: string; cta?: Reply["cta"] };

/**
 * RAYA'S CHAT PANEL (opened from the footer's main character, CrowdScene.tsx), the way the
 * reference reel's footer opens its owner's AI assistant: tap a question or type one, and RAYA
 * answers, its orb swelling while it "speaks". Replies are scripted from the site's own data
 * (answers.ts) and say so; the real RAYA runs on his Mac. A reply can carry one action: open a
 * project, a page, or an email. Reduced motion: replies appear whole, the orb stays still.
 */
export function RayaChat({ time, onClose }: { time: string | null; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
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
    <div role="dialog" aria-modal="true" aria-labelledby="raya-title" className="raya-panel flex h-full flex-col rounded-[24px] border border-cream/12 bg-[#1A1410] p-4 text-cream shadow-[0_24px_60px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-3 border-b border-cream/10 pb-3">
        <div aria-hidden="true" className="ask-voice" data-speaking={speaking || undefined}>
          <div className="ask-orb relative size-11 shrink-0">
            <span className="ask-ring" />
            <span className="ask-core" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p id="raya-title" className="font-bold leading-tight">
            RAYA
          </p>
          <p className="t-label text-[0.62rem] text-cream/55">Suchindra’s assistant</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close RAYA" className="grid size-9 place-items-center rounded-full border border-cream/20 text-lg leading-none hover:bg-cream hover:text-ink">
          ×
        </button>
      </div>
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          <div ref={log} className="ask-log flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1 text-[0.95rem]">
            {msgs.map((m, i) => {
              const isLast = i === msgs.length - 1;
              const text = isLast && m.from === "raya" ? m.text.slice(0, typed) : m.text;
              const done = !isLast || !speaking;
              return m.from === "me" ? (
                <p key={i} className="max-w-[85%] self-end rounded-[18px] rounded-br-md bg-cream px-4 py-2.5 font-semibold text-ink">
                  {m.text}
                </p>
              ) : (
                <div key={i} className="max-w-[90%] rounded-[18px] rounded-bl-md bg-[#2A221C] px-4 py-3 leading-relaxed">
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

          <div className="mt-3 flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button key={c.id} type="button" disabled={speaking} onClick={() => say(c.ask, c.reply(time), c.id)} className="ask-chip">
                {c.ask}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="mt-3 flex items-center gap-2 rounded-full bg-[#120D0A] py-1.5 pl-4 pr-1.5">
            <label htmlFor="ask-input" className="sr-only">
              Ask RAYA about Suchindra
            </label>
            <input
              ref={input}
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
          <p className="t-label mt-2.5 text-[0.58rem] text-cream/45">Scripted replies in RAYA’s voice · the real RAYA runs on my Mac</p>
        </div>
    </div>
  );
}
