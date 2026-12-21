import { projects, type Project, type ProjectSlug } from "./projects";

/**
 * WHERE EACH PROJECT SITS ON THE BENCH, AND WHICH CHIPS FIND IT.
 *
 * Positions are in bench units (the table is 12 wide, x -6…6, and 7 deep, z -3.5…3.5, the front
 * edge at z = +3.5 nearest the camera). The middle of the front edge stays clear: his card stands
 * there. `turn` is the object's rotation about the vertical axis, in degrees. Every object is
 * scaled to the same footprint (bench/build.ts) and sits on its own coaster.
 *
 * The objects are illustrations built in code, never models of real hardware: each is an
 * iconic shape (a laptop, a board, a bag) carrying the project's one accent colour.
 */
export const BENCH: Record<ProjectSlug, { x: number; z: number; turn: number }> = {
  // Reading order, each on its coaster: 01–04 across the back, 05–08 across the front.
  "raya-assistant": { x: -4.5, z: -1.45, turn: 0 },
  "esp32-home-automation": { x: -1.5, z: -1.45, turn: 0 },
  "ev-charging-stations": { x: 1.5, z: -1.45, turn: 0 },
  "infinos-website": { x: 4.5, z: -1.45, turn: 0 },
  "infinos-app": { x: -4.5, z: 1.45, turn: 0 },
  "brain-matrix": { x: -1.5, z: 1.45, turn: 0 },
  "simplein-school": { x: 1.5, z: 1.45, turn: 0 },
  "ai-3d-studio": { x: 4.5, z: 1.45, turn: 0 },
};

/**
 * The chips. Every membership follows from the project's own data in projects.ts (its category,
 * stack and links), so a chip never claims more than the project page does.
 */
export const CHIPS: { id: string; label: string; test: (p: Project) => boolean }[] = [
  // Physical hardware in the build: an ESP32, the charging stations, the smart bag's sensors, an EEG headset over Bluetooth LE.
  { id: "hardware", label: "Hardware", test: (p) => ["esp32-home-automation", "ev-charging-stations", "infinos-app", "brain-matrix"].includes(p.slug) },
  // AI is the product: the assistant, and the image-to-3D studio's local AI generation.
  { id: "ai", label: "AI", test: (p) => ["raya-assistant", "ai-3d-studio"].includes(p.slug) },
  // Both a front end and a server of his own in the stack (Express, FastAPI, Supabase).
  { id: "fullstack", label: "Full-stack", test: (p) => ["infinos-app", "simplein-school", "brain-matrix", "ai-3d-studio"].includes(p.slug) },
  // Something you can open in a browser right now (the project has a live link).
  { id: "live", label: "Live now", test: (p) => p.links.some((l) => l.kind === "live") },
];

export const chipSlugs = (id: string) => {
  const chip = CHIPS.find((c) => c.id === id);
  return chip ? projects.filter(chip.test).map((p) => p.slug) : [];
};
