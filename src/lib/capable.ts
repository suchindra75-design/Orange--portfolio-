"use client";

/**
 * Can this visit draw a 3D scene? WebGL works and Save-Data is off. Tested once per visit (one
 * throwaway context), shared by the home bench, the project spin and the /projects spiral.
 */
let cached: { ok: boolean; reason: string } | null = null;
export function webglCapable() {
  if (cached) return cached;
  const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  let gl = false;
  if (!saveData) {
    try {
      const c = document.createElement("canvas");
      gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      gl = false;
    }
  }
  const reason = saveData ? "Save-Data is on" : !gl ? "WebGL is unavailable (is hardware acceleration off?)" : "";
  cached = { ok: !reason, reason };
  return cached;
}
