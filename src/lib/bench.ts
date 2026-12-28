"use client";

import type { ProjectSlug } from "@/content/projects";

/**
 * THE BENCH'S SHARED STATE (one module, no React state in any frame loop).
 *
 * The home hero's crane, the 3D bench, its DOM layer (index rail, hit areas, labels, tour panel)
 * and the character all read and write this one place. It is written from input and from GSAP's
 * ticker, and read inside the render loop, so nothing here ever triggers a React render on its
 * own; DOM that needs to react subscribes.
 *
 *   crane     0 → 1 as the hero cranes over into the bench (scrubbed by scroll)
 *   step      the scroll tour's position, 0 … TOUR_UNITS (or -1 before it starts): see tourFrame
 *   hover     the object being pointed at or focused (rail, hit area, keyboard)
 *   focus     the object the camera flies to when it is opened
 *   look      a point on screen the character should look at (an object), or null for the cursor
 *   lookAt    the same, for something that moves: he follows the element wherever the camera takes it
 */
export type BenchState = {
  crane: number;
  step: number;
  hover: ProjectSlug | null;
  focus: ProjectSlug | null;
  look: { x: number; y: number } | null;
  lookAt: HTMLElement | null;
};

const state: BenchState = { crane: 0, step: -1, hover: null, focus: null, look: null, lookAt: null };
const listeners = new Set<(s: BenchState) => void>();
let renderer: (() => void) | null = null;

export const bench = {
  get: () => state,
  /** Merge a change, ask the bench for a frame, and tell subscribers. */
  set(patch: Partial<BenchState>) {
    let changed = false;
    for (const k of Object.keys(patch) as (keyof BenchState)[]) {
      if (state[k] !== patch[k]) {
        (state as Record<string, unknown>)[k] = patch[k];
        changed = true;
      }
    }
    if (!changed) return;
    renderer?.();
    listeners.forEach((l) => l(state));
  },
  subscribe(l: (s: BenchState) => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  /** The 3D bench registers how to ask itself for a frame. */
  setRenderer(fn: (() => void) | null) {
    renderer = fn;
  },
  requestRender: () => renderer?.(),
};

/**
 * The scroll tour. After the crane, scrolling walks the camera to each project in turn:
 *   step 0 → 0.5      the camera leaves the overview for the first project
 *   then one unit per project: it holds on the project for most of the unit, then glides on
 *   step N → N + 1    it returns to the overview, and the page carries on
 * Returns which projects the camera is between (a → b, by k), how far into the tour it is (w:
 * 0 at the overview, 1 on a project), and the project the panel should show.
 */
export const TOUR_HOLD = 0.55;
export function tourFrame(step: number, n: number) {
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  if (step < 0) return { a: 0, b: 0, k: 0, w: 0, current: -1 };
  if (step <= 0.5) return { a: 0, b: 0, k: 0, w: ease(step / 0.5), current: step > 0.25 ? 0 : -1 };
  if (step >= n) return { a: n - 1, b: n - 1, k: 0, w: 1 - ease(clamp(step - n)), current: step - n < 0.5 ? n - 1 : -1 };
  const q = step - 0.5;
  const i = Math.floor(q);
  const f = q - i;
  if (i >= n - 1 || f < TOUR_HOLD) return { a: Math.min(i, n - 1), b: Math.min(i, n - 1), k: 0, w: 1, current: Math.min(i, n - 1) };
  const k = ease((f - TOUR_HOLD) / (1 - TOUR_HOLD));
  return { a: i, b: i + 1, k, w: 1, current: k > 0.5 ? i + 1 : i };
}

/**
 * The hero's intro timeline (Hero.tsx). The crane finishes it the moment it starts, so the two
 * never fight over the same stickers and line if the visitor scrolls during the intro.
 */
export const heroIntro: { tl: { progress(): number; progress(v: number): unknown } | null } = { tl: null };

/** His card on the bench: how small it gets, and how far into the crane it has got there. */
export const CARD_SMALL = 0.26;
export const CARD_THERE = 0.55;
