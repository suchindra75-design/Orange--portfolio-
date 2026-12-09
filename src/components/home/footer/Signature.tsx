"use client";

import { site } from "@/content/site";
import { mainProjects } from "@/content/projects";
import { scrollToTarget } from "@/lib/scroll";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import { CrowdScene } from "./CrowdScene";

/**
 * FOOTER, PART 3: THE SIGNATURE (orange).
 * "See you around.", every way to reach him, the work, where he is right now, and then the finale:
 * the main character standing in a hand-drawn crowd that parts to reveal him (CrowdScene.tsx).
 */
export function Signature({ time }: { time: string | null }) {
  const email = site.links.find((l) => l.label === "Email");
  const elsewhere = site.links.filter((l) => l.label !== "Email" && l.href);
  const first = site.name.split(" ")[0].toUpperCase();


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

      {/* The finale: the main character in his crowd (CrowdScene.tsx). */}
      <CrowdScene name={first} time={time} />
    </section>
  );
}
