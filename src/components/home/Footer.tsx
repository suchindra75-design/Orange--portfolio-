"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { site } from "@/content/site";
import { mainProjects } from "@/content/projects";
import { scrollToTarget } from "@/lib/scroll";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import { Peel, StickerSheet } from "./StickerSheet";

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

/** Each project's own accent (its world palette), for the dot on its sticker. */
const dot = (c: string) => <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-full border-2 border-ink" style={{ background: c }} />;

/**
 * THE FOOTER (every page): an ink band holding a sticker sheet. Every way to reach him, every
 * project and where he is right now is a die-cut sticker you can peel off and throw
 * (StickerSheet.tsx). No photograph: the sheet itself is the signature.
 */
export function Footer() {
  const root = useRef<HTMLElement>(null);
  const time = useHydTime(root);
  const email = site.links.find((l) => l.label === "Email");
  const elsewhere = site.links.filter((l) => l.label !== "Email" && l.href);

  return (
    <footer ref={root} id="site-footer" data-ground="dark" aria-labelledby="footer-title" className="relative z-[3] text-paper">
      <div className="-mt-10 rounded-t-[40px] bg-ink px-[var(--gutter)] pb-10 pt-[clamp(4rem,11svh,7rem)]">
        <h2 id="footer-title" className="t-name text-[clamp(3rem,8vw,7.5rem)] leading-[0.88] tracking-[-0.05em] text-paper">
          See you <span className="text-pop">around.</span>
        </h2>

        <StickerSheet className="mt-[clamp(2rem,6svh,3.5rem)]">
          {/* The name, as the biggest sticker on the sheet */}
          <Peel tilt={-2} className="w-full">
            <span aria-hidden="true" className="sticker-x sticker-x--ink t-name block w-fit px-[0.35em] pb-[0.12em] pt-[0.18em] text-[clamp(3.2rem,12.5vw,11rem)] leading-[0.85] tracking-[-0.05em]">
              SUCHINDRA
            </span>
          </Peel>

          {email?.href && (
            <Peel tilt={1.5}>
              <a href={email.href} className="sticker-x sticker-x--cream flex flex-col gap-1 px-5 py-4">
                <span className="t-label text-ink/70">Say hello</span>
                <span className="text-[clamp(1.15rem,2vw,1.6rem)] font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">{email.display} →</span>
              </a>
            </Peel>
          )}
          {elsewhere.map((l, i) => (
            <Peel key={l.label} tilt={i % 2 ? 3 : -3}>
              <a href={l.href!} target="_blank" rel="noreferrer" className="sticker-x sticker-x--cream flex flex-col gap-1 px-5 py-4">
                <span className="t-label text-ink/70">{l.label}</span>
                <span className="text-[1.05rem] font-bold leading-tight tracking-[-0.01em]">
                  {l.display} ↗<span className="sr-only"> (opens in a new tab)</span>
                </span>
              </a>
            </Peel>
          ))}
          <Peel tilt={-6}>
            <button
              type="button"
              onClick={() => {
                scrollToTarget(0, { duration: 1.2 });
                document.getElementById("main")?.focus({ preventScroll: true });
              }}
              className="sticker-x sticker-x--ink flex items-center justify-center gap-2 px-5 py-4 font-bold"
            >
              <span aria-hidden="true">↑</span> Back to top
            </button>
          </Peel>

          {mainProjects.map((p, i) => (
            <Peel key={p.slug} tilt={[-2, 2.5, -1.5, 3, -3, 1.5][i % 6]}>
              <ProjectLink href={`/projects/${p.slug}`} className="sticker-x sticker-x--cream flex items-center gap-2.5 px-4 py-3">
                {dot(p.world.accent)}
                <span className="t-label text-ink/70">{p.index}</span>
                <span className="font-bold leading-tight tracking-[-0.01em]">{p.title}</span>
              </ProjectLink>
            </Peel>
          ))}

          <Peel tilt={2}>
            <PageLink href="/projects" className="sticker-x sticker-x--ink flex items-center px-4 py-3 font-bold">
              All projects →
            </PageLink>
          </Peel>
          <Peel tilt={-2}>
            <PageLink href="/about" className="sticker-x sticker-x--cream flex items-center px-4 py-3 font-bold">
              About me
            </PageLink>
          </Peel>
          <Peel tilt={3}>
            <PageLink href="/lab" className="sticker-x sticker-x--cream flex items-center px-4 py-3 font-bold">
              The lab
            </PageLink>
          </Peel>

          <Peel tilt={-1.5}>
            <p className="sticker-x sticker-x--cream flex flex-col gap-1 px-5 py-4">
              <span className="t-label text-ink/70">Right now</span>
              <span className="font-semibold leading-snug">
                {site.role} at {site.current.company} · {site.education.short}, {site.education.schoolShort}
              </span>
            </p>
          </Peel>
          <Peel tilt={2.5}>
            <p className="sticker-x sticker-x--cream flex flex-col gap-1 px-5 py-4">
              <span className="t-label text-ink/70">Local time</span>
              <span className="font-bold tabular-nums">
                {site.location.split(",")[0]} · {time ?? "--:--"} IST
              </span>
            </p>
          </Peel>
        </StickerSheet>

        <div className="t-label mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-paper/70">
          <span>© {site.fullName}</span>
          <span>Designed &amp; built by me · Next.js, React Three Fiber &amp; GSAP</span>
        </div>
      </div>
    </footer>
  );
}
