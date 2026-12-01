import Image from "next/image";
import type { WorldParts, WorldProps } from "../types";

/** Fallback world: the project's real cover image, slowly drifting. */
function Cover({ project, sizes }: WorldProps & { sizes: string }) {
  if (!project.cover)
    return (
      <div className="absolute inset-0 grid place-items-center" style={{ background: project.world.bg }}>
        <span className="font-display text-[clamp(3rem,10vw,9rem)] font-medium" style={{ color: project.world.accent }}>
          {project.title}
        </span>
      </div>
    );
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: project.world.bg }}>
      <Image src={project.cover.src} alt="" fill sizes={sizes} className="world-drift object-cover" style={{ objectPosition: `50% ${project.cover.focus * 100}%` }} />
    </div>
  );
}

function GenericMini(p: WorldProps) {
  return <Cover {...p} sizes="(max-width: 768px) 100vw, 60vw" />;
}
/**
 * The hero for a project without a bespoke world: its real screenshot as a framed screen, top
 * right, on the world's ground. Full-bleed, a screenshot's own sidebar and logo collided with the
 * site's nav and the title, so it sits in a frame and leaves the bottom-left calm for the title.
 */
function GenericHero({ project }: WorldProps) {
  if (!project.cover) return <Cover project={project} sizes="100vw" />;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: project.world.bg }}>
      <div className="absolute right-[var(--gutter)] top-[calc(var(--header-h)+3.5rem)] w-[min(58vw,58rem)] rotate-[1.5deg] overflow-hidden rounded-[22px] border-2 max-md:left-[var(--gutter)] max-md:w-auto max-md:rotate-0" style={{ borderColor: project.world.ink, boxShadow: `0 12px 0 ${project.world.ink}` }}>
        <Image src={project.cover.src} alt="" width={1600} height={1000} priority sizes="(max-width: 768px) 92vw, 58vw" className="block h-auto w-full" />
      </div>
    </div>
  );
}

export const generic: WorldParts = { Mini: GenericMini, HeroVisual: GenericHero };
