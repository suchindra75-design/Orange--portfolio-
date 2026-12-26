"use client";

import { site } from "@/content/site";
import { projects } from "@/content/projects";
import { scrollToTarget } from "@/lib/scroll";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import { CopyEmail } from "@/components/chrome/CopyEmail";
import { Finale } from "./Finale";

/**
 * FOOTER, PART 2: THE SIGNATURE (orange, then ink).
 * The finale fills the screen (Finale.tsx): his name, his projects and him, always moving. Below
 * it, one compact strip carries everything a visitor may need to find: the address, the profiles,
 * every page and project, where he is, and the way back up.
 */
export function Signature({ time }: { time: string | null }) {
  const email = site.links.find((l) => l.label === "Email");
  const elsewhere = site.links.filter((l) => l.label !== "Email" && l.href);

  return (
    <section data-ground="light" aria-labelledby="footer-title" className="signature relative -mt-10 rounded-t-[40px] bg-pop text-ink">
      <Finale name={site.name.split(" ")[0].toUpperCase()} time={time} />

      <div data-ground="dark" className="relative z-[60] -mt-7 rounded-t-[28px] bg-ink px-[var(--gutter)] pb-[max(1.6rem,env(safe-area-inset-bottom))] pt-7 text-cream md:pt-9">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
          {email?.href && (
            <a href={email.href} className="max-w-full text-[clamp(1.45rem,2.6vw,2.4rem)] font-extrabold leading-tight tracking-[-0.04em] [overflow-wrap:anywhere]">
                <span className="link-u">{email.display}</span>{" "}
                <span aria-hidden="true" className="text-pop">
                  →
                </span>
              </a>
          )}
          <ul className="flex flex-wrap items-center gap-2 max-sm:[&_.pill-ink]:!px-3 max-sm:[&_button]:!px-3 md:gap-2.5">
            {email?.display && (
              <li className="[&_button]:!bg-cream [&_button]:!text-ink">
                <CopyEmail address={email.display} />
              </li>
            )}
            {elsewhere.map((l) => (
              <li key={l.label}>
                <a href={l.href!} target="_blank" rel="noreferrer" className="pill-ink t-label min-h-11 !bg-cream !text-ink">
                  {l.label} ↗<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => {
                  scrollToTarget(0, { duration: 2.2 });
                  document.getElementById("main")?.focus({ preventScroll: true });
                }}
                className="pill-ink t-label min-h-11 border-2 border-cream/40"
              >
                Top ↑<span className="sr-only"> (back to the top of the page)</span>
              </button>
            </li>
          </ul>
        </div>

        <nav aria-label="Pages and projects" className="t-label mt-6 border-t border-cream/15 pt-4 text-cream/75">
          <ul className="flex flex-wrap gap-x-5">
            {[{ href: "/projects", label: "All projects" }, ...site.nav.filter((n) => n.href !== "/projects")].map((n) => (
              <li key={n.href}>
                <PageLink href={n.href} className="inline-flex min-h-9 items-center text-cream">
                  <span className="link-u">{n.label}</span>
                </PageLink>
              </li>
            ))}
            {projects.map((p) => (
              // On phones the orbit above is the way in; the links stay for keyboards and screen readers.
              <li key={p.slug} className="max-md:sr-only max-md:focus-within:not-sr-only">
                <ProjectLink href={`/projects/${p.slug}`} className="inline-flex min-h-9 items-center">
                  <span className="link-u">{p.title}</span>
                </ProjectLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="t-label mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-cream/65">
          <span>
            <span aria-hidden="true" className="mr-2.5 inline-block size-1.5 rounded-full bg-pop align-middle" />
            {site.now.doing} · {site.location} <span className="tabular-nums">{time ?? "--:--"}</span> IST
          </span>
          <span>© {site.fullName} · Designed &amp; built by me</span>
        </div>
      </div>
    </section>
  );
}
