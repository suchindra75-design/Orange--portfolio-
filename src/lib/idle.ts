/**
 * Set-up work in small pieces. A freeze is one long task; the same work in slices with the page
 * breathing between them is invisible. `breathe` waits for a quiet moment (or `within` ms at most,
 * so a visitor who never stops scrolling still gets the scene).
 */
export const breathe = (within = 120) =>
  new Promise<void>((done) => {
    // Safari has no requestIdleCallback: the task after the next frame is the closest thing.
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => done(), { timeout: within });
    else requestAnimationFrame(() => window.setTimeout(done, 0));
  });
