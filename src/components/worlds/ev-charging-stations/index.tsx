import type { WorldParts } from "../types";
import { HeroVisual, Mini } from "./Hero";
import { Demo } from "./Demo";

/**
 * WORLD: ev-charging-stations (Hybrid EV Charging Stations, his final-year major project).
 *   Mini        The studio render of the two stations, on the world's ground.
 *   HeroVisual  The same render, large, with a slow warm light behind it.
 *   Demo        The planned energy-sharing logic, simulated in the browser with the report's
 *               example thresholds (request below 30%, donate only above 70%), badged as such.
 */
export const world: WorldParts = { Mini, HeroVisual, Demo };
