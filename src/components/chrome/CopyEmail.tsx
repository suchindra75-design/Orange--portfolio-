"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Copies the address, for people whose mail link opens the wrong app. The button answers at once:
 * it pulses (a quick press-and-release) and its word crossfades with a little blur from "Copy" to
 * "Copied", then back after a moment. Screen readers hear "Copied" through the live region.
 */
export function CopyEmail({ address }: { address: string }) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");
  const ref = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      ok = legacyCopy(address);
    }
    setState(ok ? "done" : "fail");
    const b = ref.current;
    // Restart the pulse even on a second quick click.
    if (b && ok) {
      b.removeAttribute("data-pulse");
      void b.offsetWidth;
      b.setAttribute("data-pulse", "");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };

  const word = state === "done" ? "Copied" : state === "fail" ? "Select it above" : "Copy";
  return (
    <>
      <button ref={ref} type="button" onClick={copy} className="copy-email pill-ink t-label" onAnimationEnd={(e) => e.target === e.currentTarget && e.currentTarget.removeAttribute("data-pulse")}>
        <span key={word} className="copy-email-word">
          {word}
        </span>
        <span className="sr-only"> the email address</span>
      </button>
      <span className="sr-only" aria-live="polite">
        {state === "done" ? "Email address copied" : state === "fail" ? "Couldn't copy: select the address and copy it yourself" : ""}
      </span>
    </>
  );
}

/** For browsers that refuse the async clipboard: copy from a hidden text field. */
function legacyCopy(text: string) {
  const back = document.activeElement as HTMLElement | null;
  const t = document.createElement("textarea");
  t.value = text;
  t.setAttribute("readonly", "");
  t.style.cssText = "position:fixed;opacity:0;pointer-events:none";
  document.body.appendChild(t);
  t.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  t.remove();
  back?.focus({ preventScroll: true });
  return ok;
}
