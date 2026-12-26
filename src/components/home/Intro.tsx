import Image from "next/image";
import { site } from "@/content/site";
import { projects } from "@/content/projects";
import { PageLink, ProjectLink } from "@/components/chrome/Links";
import { TiltCard } from "@/components/motion/tilt-card";
import { Reveal } from "@/components/ui/Reveal";
import { RayaTile } from "./hello/RayaTile";

/** Hello: who he is in one line, then four tiles you can use: the build on the desk now, RAYA, his jobs, his eight builds. */
export function Intro() {
  const ev = projects.find((p) => p.slug === "ev-charging-stations")!;
  const path = [
    ...site.previous.map((p) => ({ k: p.company, v: p.role, t: p.period })),
    { k: site.education.schoolShort, v: site.education.short, t: site.education.years },
  ];
  return (
    <section id="intro" data-ground="dark" aria-labelledby="intro-title" className="curtain sheet-m relative bg-ink text-cream">
      <div className="section py-[clamp(5rem,13svh,8.5rem)]">
        <div className="grid items-end gap-x-12 gap-y-7 lg:grid-cols-12">
          <Reveal as="h2" id="intro-title" className="t-name max-w-[17ch] text-[clamp(2.4rem,5vw,4.6rem)] leading-[0.98] tracking-[-0.04em] lg:col-span-7">
            I build what goes between an idea and a product that works.
          </Reveal>
          <div className="lg:col-span-5">
            <p className="max-w-[34rem] text-[1.1rem] leading-[1.55] text-cream/80">
              The <span className="hl">interface</span> someone touches, the <span className="hl">server and data</span> behind it, and sometimes the <span className="hl">circuit</span> under it. I direct AI tools, review every
              change, and own the result.
            </p>
            <PageLink href="/about" className="pill-cream mt-6">
              More about me
            </PageLink>
          </div>
        </div>

        <div className="hello-grid mt-[clamp(2.5rem,6svh,4.5rem)] grid gap-4 lg:grid-cols-12 lg:gap-5">
          <TiltCard max={5} glare={false} className="overflow-visible rounded-[28px] lg:col-span-5">
            <ProjectLink href={`/projects/${ev.slug}`} className="hello-tile hello-now group h-full bg-pop text-ink">
              <Image src="/bench/ev-charging-stations.webp" alt="" width={1000} height={761} sizes="(min-width: 1024px) 38vw, 92vw" className="hello-now-img" />
              <span className="hello-title mt-auto">On my desk now</span>
              <span className="mt-1.5 max-w-[26ch] text-[1.05rem] font-medium leading-snug">{site.now.doing}</span>
            </ProjectLink>
          </TiltCard>
          <RayaTile />

          <div className="hello-tile bg-cream text-ink lg:col-span-5">
            <h3 className="hello-title">Where I’ve been</h3>
            <ul className="mt-auto pt-8">
              {path.map((p) => (
                <li key={p.k} className="flex items-baseline justify-between gap-4 border-t border-ink/15 py-3 last:pb-0">
                  <span>
                    <span className="block font-bold tracking-[-0.01em]">{p.k}</span>
                    <span className="text-[0.95rem] text-ink/75">{p.v}</span>
                  </span>
                  <span className="shrink-0 text-[0.95rem] text-ink/75">{p.t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="hello-tile bg-graphite text-cream lg:col-span-7">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="hello-title">Eight builds</h3>
              <PageLink href="/projects" className="-my-2 inline-flex min-h-11 items-center text-[1rem] font-semibold underline decoration-cream/30 underline-offset-4 hover:decoration-cream">
                See them all
              </PageLink>
            </div>
            <ul className="hello-shelf mt-auto">
              {projects.map((p) => (
                <li key={p.slug}>
                  <ProjectLink href={`/projects/${p.slug}`} className="hello-shelf-link">
                    <Image src={`/bench/${p.slug}.webp`} alt="" width={1000} height={760} sizes="(min-width: 1024px) 14vw, 40vw" />
                    <span>{p.title}</span>
                  </ProjectLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
