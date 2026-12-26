import { PageLink } from "@/components/chrome/Links";
import { IdeaStage } from "./hello/IdeaStage";
import { Board } from "./hello/Board";
import { RayaTile } from "./hello/RayaTile";

/** Hello, in three acts: an idea becomes a product (dots), the journey so far (a flip board), and RAYA, who answers. */
export function Intro() {
  return (
    <section id="intro" data-ground="dark" aria-labelledby="intro-title" className="sheet-m relative bg-ink text-cream">
      <IdeaStage />
      <div className="section pb-[clamp(5rem,13svh,8.5rem)]">
        <Board />
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <RayaTile />
          <div className="hello-tile bg-cream text-ink lg:col-span-4">
            <p className="text-[clamp(1.3rem,1.9vw,1.75rem)] font-semibold leading-[1.22] tracking-[-0.025em]">The interface someone touches, the server and data behind it, and sometimes the circuit under it.</p>
            <p className="mt-4 text-[1.05rem] text-ink/75">I direct AI tools, review every change, and own the result.</p>
            <PageLink href="/about" className="pill-ink t-label mt-auto self-start">
              More about me
            </PageLink>
          </div>
        </div>
      </div>
    </section>
  );
}
