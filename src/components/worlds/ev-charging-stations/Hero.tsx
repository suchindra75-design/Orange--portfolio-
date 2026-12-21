import Image from "next/image";
import type { WorldProps } from "../types";

/** The studio render of the design (a 3D illustration, not a photo of the prototype). */
const SRC = "/work/ev-charging-stations/hero.webp";

/** HERO: the render, large, top right, over a slow warm light, leaving the bottom left for the title. */
export function HeroVisual({ project }: WorldProps) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: project.world.bg }} aria-hidden="true">
      <div className="ev-sun absolute right-[-10%] top-[-20%] aspect-square w-[min(90vw,70rem)] rounded-full" />
      <div className="absolute right-[2%] top-[calc(var(--header-h)+1rem)] w-[min(66vw,64rem)] max-md:left-[4%] max-md:right-[4%] max-md:top-[calc(var(--header-h)+3rem)] max-md:w-auto">
        <Image src={SRC} alt="" width={1600} height={1100} priority sizes="(max-width: 768px) 92vw, 66vw" className="world-drift block h-auto w-full" />
      </div>
    </div>
  );
}

/** MINI: the same render, centred on the ground (the /projects plates). */
export function Mini({ project }: WorldProps) {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden" style={{ background: project.world.bg }} aria-hidden="true">
      <div className="ev-sun absolute inset-[-30%] rounded-full opacity-70" />
      <Image src={SRC} alt="" width={1600} height={1100} sizes="(max-width: 768px) 90vw, 50vw" className="relative w-[92%] max-w-none" />
    </div>
  );
}
