"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/hooks";
import { site } from "@/content/site";
import { mainProjects } from "@/content/projects";
import { scrollToTarget } from "@/lib/scroll";
import { PageLink, ProjectLink } from "@/components/chrome/Links";

/**
 * FOOTER, PART 3: THE SIGNATURE (orange).
 * "See you around.", every way to reach him, the work, where he is right now, and then his name,
 * enormous, running off the bottom of the page. The letters are alive: they jump and tilt as the
 * cursor passes over them (each on its own spring), and a click flips a letter over and inks it.
 * Reduced motion: the name stands still.
 */
export function Signature({ time }: { time: string | null }) {
  const nameRef = useRef<HTMLDivElement>(null);
  const email = site.links.find((l) => l.label === "Email");
  const elsewhere = site.links.filter((l) => l.label !== "Email" && l.href);
  const first = site.name.split(" ")[0].toUpperCase();

  useEffect(() => {
    const row = nameRef.current!;
    if (prefersReducedMotion()) return;
    const letters = Array.from(row.querySelectorAll<HTMLElement>("[data-letter]"));
    const st = letters.map(() => ({ y: 0, vy: 0, r: 0, vr: 0 }));
    const p = { x: -1e4, y: -1e4, inside: false };
    let raf = 0;
    const frame = () => {
      raf = 0;
      let moving = false;
      letters.forEach((el, i) => {
        const b = el.getBoundingClientRect();
        const cx = b.left + b.width / 2;
        const dx = p.x - cx;
        const reach = Math.max(150, b.width * 2);
        const near = p.inside && p.y > b.top - 140 ? Math.max(0, 1 - Math.abs(dx) / reach) : 0;
        const ty = -near * near * b.height * 0.34;
        const tr = near * (dx > 0 ? -11 : 11);
        const s = st[i];
        s.vy = (s.vy + (ty - s.y) * 0.16) * 0.74;
        s.vr = (s.vr + (tr - s.r) * 0.14) * 0.74;
        s.y += s.vy;
        s.r += s.vr;
        el.style.transform = `translateY(${s.y.toFixed(1)}px) rotate(${s.r.toFixed(2)}deg)`;
        if (Math.abs(s.vy) > 0.05 || Math.abs(s.y - ty) > 0.3 || Math.abs(s.r - tr) > 0.05) moving = true;
      });
      if (moving || p.inside) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const section = row.closest("section")!;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      p.x = e.clientX;
      p.y = e.clientY;
      p.inside = true;
      wake();
    };
    const onLeave = () => {
      p.inside = false;
      wake();
    };
    // A click flips a letter over and inks it (and back).
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-letter]");
      if (!el) return;
      const flip = el.animate([{ rotate: "y 0deg" }, { rotate: "y 360deg" }], { duration: 650, easing: "cubic-bezier(.3,1.4,.5,1)" });
      // Switch the ink while the letter is edge-on, so the change itself is never seen.
      window.setTimeout(() => el.toggleAttribute("data-inked"), 150);
      void flip;
    };
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    row.addEventListener("click", onClick);
    return () => {
      cancelAnimationFrame(raf);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      row.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <section data-ground="light" aria-labelledby="footer-title" className="signature relative -mt-10 overflow-hidden rounded-t-[40px] bg-pop text-ink">
      <div className="px-[var(--gutter)] pt-[clamp(4rem,11svh,7rem)]">
        <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <h2 id="footer-title" className="t-name text-[clamp(3.2rem,8.5vw,8rem)] leading-[0.86] tracking-[-0.05em]">
            See you <span className="text-cream">around.</span>
          </h2>
          <button
            type="button"
            onClick={() => {
              scrollToTarget(0, { duration: 2.2 });
              document.getElementById("main")?.focus({ preventScroll: true });
            }}
            className="group flex items-center gap-4 justify-self-start md:mb-[1.2vw] md:flex-col md:justify-self-end"
          >
            <span className="grid size-[4.5rem] place-items-center rounded-full border-2 border-ink bg-cream shadow-[0_6px_0_var(--color-ink)] transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_10px_0_var(--color-ink)] md:size-24">
              <svg aria-hidden="true" viewBox="0 0 16 28" className="h-7 w-4 overflow-visible transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:-translate-y-1.5">
                <path d="M8 27 V2 M1.5 8.5 L8 2 L14.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="t-label">Back to top</span>
          </button>
        </div>

        <div className="mt-[6svh] grid gap-x-10 gap-y-10 border-t-2 border-ink/15 pt-8 md:grid-cols-3">
          <div>
            <p className="t-label text-ink/70">Say hello</p>
            {email?.href && (
              <a href={email.href} className="mt-4 inline-block text-[clamp(1.3rem,2vw,1.8rem)] font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">
                <span className="link-u">{email.display}</span> <span aria-hidden="true">→</span>
              </a>
            )}
            <ul className="mt-5 grid gap-2">
              {elsewhere.map((l) => (
                <li key={l.label}>
                  <a href={l.href!} target="_blank" rel="noreferrer" className="inline-flex items-baseline gap-3 text-[1.02rem]">
                    <span className="t-label w-[5.5rem] text-ink/70">{l.label}</span>
                    <span className="link-u">{l.display}</span> <span aria-hidden="true">↗</span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <nav aria-label="The work">
            <p className="t-label text-ink/70">The work</p>
            <ol className="mt-4 grid gap-1.5">
              {mainProjects.map((p) => (
                <li key={p.slug}>
                  <ProjectLink href={`/projects/${p.slug}`} className="flex items-baseline gap-4 text-[1.02rem]">
                    <span className="t-label w-6 shrink-0 text-ink/70">{p.index}</span>
                    <span className="link-u">{p.title}</span>
                  </ProjectLink>
                </li>
              ))}
            </ol>
            <p className="t-label mt-5 flex flex-wrap gap-x-5 gap-y-2 text-ink/80">
              <PageLink href="/projects" className="link-u">
                All projects
              </PageLink>
              <PageLink href="/about" className="link-u">
                About
              </PageLink>
              <PageLink href="/lab" className="link-u">
                The lab
              </PageLink>
              <PageLink href="/contact" className="link-u">
                Contact
              </PageLink>
            </p>
          </nav>
          <div>
            <p className="t-label text-ink/70">Right now</p>
            <p className="mt-4 text-[1.02rem]">
              {site.role} at {site.current.company}
            </p>
            <p className="mt-1 text-[1.02rem] text-ink/75">
              {site.education.short} · {site.education.schoolShort}
            </p>
            <p className="mt-5 flex items-center gap-3 text-[0.95rem] text-ink/80">
              <span aria-hidden="true" className="inline-block size-2 rounded-full bg-ink" />
              <span>
                {site.location} · <span className="tabular-nums">{time ?? "--:--"}</span> IST
              </span>
            </p>
          </div>
        </div>

        <div className="t-label mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-ink/75">
          <span>© {site.fullName}</span>
          <span>Designed &amp; built by me · Next.js, React Three Fiber &amp; GSAP</span>
        </div>
      </div>

      {/* The name, enormous, running off the page. Each letter is alive. */}
      <div ref={nameRef} aria-hidden="true" className="signature-name t-name mt-[4svh] flex select-none justify-center">
        {first.split("").map((ch, i) => (
          <span key={i} data-letter className="signature-letter">
            {ch}
          </span>
        ))}
      </div>
    </section>
  );
}
