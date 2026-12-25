/**
 * HOW SHARP A CANVAS DRAWS. A canvas costs what its pixels cost, so the cap is a pixel budget, not
 * a ratio: 1.5x on a laptop's full screen is 2.9 million pixels, while the same 1.5x on a phone is
 * 0.7 million stretched over a 3x screen (a quarter of its real pixels, and it looked it).
 *
 * Never below the old 1.5x cap, never above the screen's own ratio (or 3x).
 */
export function crispDpr(w: number, h: number, budget = 2_100_000) {
  if (typeof window === "undefined") return 1;
  const own = Math.min(window.devicePixelRatio || 1, 3);
  return Math.min(own, Math.max(1.5, Math.sqrt(budget / Math.max(1, w * h))));
}
