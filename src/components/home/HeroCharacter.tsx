"use client";

import { crispDpr } from "@/lib/crisp";
import { useEffect, useRef } from "react";
import NextImage from "next/image";
import { character } from "@/content/character";
import { bench, CARD_SMALL, CARD_THERE } from "@/lib/bench";
import { prefersReducedMotion } from "@/lib/hooks";
import { ANG, MAG, N, RING, RING_NODES, angDiff, route } from "./poseGraph";

/**
 * The hero character: the owner's own head-turn animation, played one real frame at a time.
 *
 * How he follows the cursor:
 * - Frames come from his character video (tools/character/extract.py, metadata in
 *   content/character.ts). Each frame says which way it looks (screen angle) and how far (mag).
 *   The video turns his head in a full circle, so almost every direction exists only as a full
 *   turn; only "up" and "up-left" also have the in-between frames of the head turning out.
 * - So there are two kinds of pose to aim for: looking at you (the cursor is on his face) or
 *   turned toward the cursor (the full-turn frame nearest its direction). That is what makes him
 *   respond the moment the cursor leaves his face, instead of waiting for it to travel far away.
 * - He never jumps. The frames form a graph: neighbours in the video and on the circle. The shown frame travels the shortest route to the aimed pose through every real frame
 *   on the way, picking up speed and easing into the pose. Frames are never blended, and the
 *   picture never moves (no CSS 3D).
 * - He keeps his eyes on things while the page scrolls: his own card and the object he watches
 *   both move, so the aim is worked out again on every scrolled frame.
 * - Two sizes of each turn: a light one for moving, held ready, and a fine one fetched when he
 *   stops there, so what you actually look at is sharp.
 * - Idle: the video's own blink, and now and then a small glance up and away (the gentle
 *   in-between frames, there and back).
 * - Phones: a touch on the hero turns him toward your finger, then he looks back at you.
 * - Reduced motion: the still centre frame only.
 *
 * The <img> holds the centre frame from the first paint; the canvas covers it once ready.
 */

const FACE = { x: 0.5, y: 0.34 }; // where his face sits in the frame (centre frame), as fractions
const EYE_IN = 0.14; // cursor closer than this many card-heights to his face: look at you
const EYE_OUT = 0.18; // ...and further than this to turn away again (hysteresis, no flicker)
const AIM_HOLD = (4 * Math.PI) / 180; // a new full turn must be this much closer in angle
const GAP_HOLD = (16 * Math.PI) / 180; // ...and this much closer when it lies across the circle's gap (a long way round)
const GAP_WAIT = 260; // ...for this long, so something gliding past doesn't send him there and back (ms)
const FACE_HOLD = 140; // while the page scrolls past the cursor, it must rest on his face this long to count (ms)
const PACE = { from: 24, per: 9, max: 125, ease: 70 }; // frames a second: slow near the pose, faster the further away it is
const FINE_REST = 90; // he has to stop this long before the fine picture is fetched (ms)
const FINE_KEEP = 5; // fine pictures held at once

/** A frame, decoded off the main thread into a GPU-ready bitmap (drawing it never decodes). */
type Frame = { bmp: ImageBitmap; name: string };
function load(src: string): Promise<Frame | null> {
  const name = src.slice(src.lastIndexOf("/") + 1);
  return fetch(src)
    .then((r) => (r.ok ? r.blob() : Promise.reject()))
    .then((b) => createImageBitmap(b))
    .then(
      (bmp) => ({ bmp, name }),
      () => null,
    );
}

export function HeroCharacter({ alt }: { alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current!;
    const cv = canvas.current!;
    if (prefersReducedMotion()) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    let alive = true;
    const img: (Frame | null)[] = new Array(N).fill(null); // img[0] is the centre frame
    let blink: Frame[] = [];
    let drawn: Frame | null = null;

    // Pose state: the node shown, the node aimed at, and the route between them.
    let at = 0;
    let aim = 0;
    let path: number[] = [];
    let stepAcc = 0;
    let pace = 0; // frames a second, right now
    let looking = true; // the cursor is on his face (with hysteresis)

    let pointer: { x: number; y: number } | null = null;
    let lastInput = performance.now();
    let blinkAt = performance.now() + 2500 + Math.random() * 2500;
    let blinkStart = -1;
    let glanceUntil = 0;
    let glanceNext = performance.now() + 7000;
    let release = 0;
    let faceSince = 0; // when the cursor came onto his face
    let acrossSince = 0; // when what he watches crossed the circle's gap
    let scrolledAt = 0; // when the page last moved him
    let small = bench.get().crane >= CARD_THERE; // he's the little card on the bench
    let ready = false; // every turn has arrived (he doesn't start turning through gaps)

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const has = (i: number) => img[i] !== null;

    /** On phones he has stepped out of the picture by the time the bench is up: nothing to draw. */
    const away = () => small && window.innerWidth / window.innerHeight < 0.75;

    // --- canvas size and drawing -------------------------------------------------------------
    const size = () => {
      // offset sizes: the card is tilted, and scaled down by the crane, and neither is his real size.
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      // On the bench he's drawn small: a big canvas squeezed to a quarter comes out rough.
      const s = crispDpr(w, h, 1_600_000) * (small ? CARD_SMALL * 1.5 : 1);
      const W = Math.max(1, Math.round(w * s));
      const H = Math.max(1, Math.round(h * s));
      if (cv.width === W && cv.height === H) return;
      cv.width = W;
      cv.height = H;
      if (drawn) paint(drawn, true);
    };
    const paint = (f: Frame, force = false) => {
      if (f === drawn && !force) return;
      drawn = f;
      // Cover-fit, anchored to the bottom (the shoulders sit on the card's lower edge).
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const k = Math.max(cv.width / f.bmp.width, cv.height / f.bmp.height);
      const w = f.bmp.width * k;
      const h = f.bmp.height * k;
      ctx.clearRect(0, 0, cv.width, cv.height); // the frames are cut out: nothing may show from the last one
      ctx.drawImage(f.bmp, (cv.width - w) / 2, cv.height - h, w, h);
      el.dataset.live = "";
      el.dataset.frame = f.name; // which frame is up, and how many pixels tall (tests, devtools)
      el.dataset.px = String(f.bmp.height);
    };

    // --- the fine pictures (fetched only for a pose he rests in) ------------------------------
    const fineOnes = new Map<number, Frame>();
    let fineTimer = 0;
    const settle = (n: number) => {
      window.clearTimeout(fineTimer);
      const have = fineOnes.get(n);
      if (n === 0 || small || cv.height < 760) return;
      if (have) return paint(have);
      fineTimer = window.setTimeout(() => {
        load(character.frames[n - 1].src.replace("/look-", "/fine/look-")).then((fr) => {
          if (!fr) return;
          if (!alive || fineOnes.has(n)) return fr.bmp.close();
          fineOnes.set(n, fr);
          for (const [k, old] of fineOnes) {
            if (fineOnes.size <= FINE_KEEP) break;
            if (old === drawn || k === n) continue;
            old.bmp.close();
            fineOnes.delete(k);
          }
          if (at === n && !path.length && !small) paint(fr);
        });
      }, FINE_REST);
    };

    // --- choosing what to aim at -------------------------------------------------------------
    /** The full turn nearest a direction, among the frames that have arrived. */
    const nearestTurn = (a: number) => {
      let best = -1;
      for (const i of RING_NODES) if (has(i) && (best < 0 || angDiff(ANG[i], a) < angDiff(ANG[best], a))) best = i;
      return best;
    };
    /** A gentle in-between frame (for idle glances): the one nearest a direction and a small turn. */
    const nearestSoft = (a: number, m: number) => {
      let best = -1;
      let bd = Infinity;
      for (let i = 1; i < N; i++) {
        if (!has(i) || MAG[i] >= RING) continue;
        const d = Math.hypot(MAG[i] * Math.cos(ANG[i]) - m * Math.cos(a), MAG[i] * Math.sin(ANG[i]) - m * Math.sin(a));
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };
    /** Whether turning from one full turn to another goes by way of looking at you. */
    const crosses = (from: number, to: number) => route(from, to, has).includes(0);
    const setAim = (n: number) => {
      if (n < 0 || n === aim) return;
      aim = n;
      path = route(at, aim, has);
    };

    // --- the loop (runs only while something is moving and the hero is on screen) -----------
    let settled = -1; // the pose he has stopped in
    let raf = 0;
    let last = 0;
    let visible = false;
    const tick = (t: number) => {
      raf = 0;
      if (!alive || !visible || away() || !img[0]) return;
      const dt = Math.min(34, last ? t - last : 1000 / 60);
      last = t;
      const now = performance.now();

      // On the home bench he looks at the object you point at; otherwise at your cursor.
      const st = bench.get();
      let target = st.look ?? pointer;
      if (!st.look && st.lookAt) {
        const o = st.lookAt.getBoundingClientRect();
        target = { x: o.left + o.width / 2, y: o.top + o.height * 0.4 };
      }
      if (!ready) target = null;
      if (target) {
        const r = el.getBoundingClientRect();
        const dx = target.x - (r.left + r.width * FACE.x);
        const dy = target.y - (r.top + r.height * FACE.y);
        const d = Math.hypot(dx, dy) / r.height;
        if (d >= EYE_IN) faceSince = 0;
        else if (!faceSince) faceSince = now;
        const passing = now - scrolledAt < 200 && now - faceSince < FACE_HOLD;
        looking = looking ? d < EYE_OUT : d < EYE_IN && !passing;
        if (looking) {
          acrossSince = 0;
          setAim(0);
        } else {
          const a = Math.atan2(dy, dx);
          // Hold the current full turn unless another is clearly nearer (no back-and-forth).
          const n = nearestTurn(a);
          const turned = MAG[aim] >= RING && has(aim);
          const across = turned && n >= 0 && crosses(aim, n);
          if (!across) acrossSince = 0;
          else if (!acrossSince) acrossSince = now;
          const held = turned && (angDiff(ANG[aim], a) <= angDiff(ANG[n], a) + (across ? GAP_HOLD : AIM_HOLD) || (across && now - acrossSince < GAP_WAIT));
          if (n >= 0 && !held) setAim(n);
        }
      } else if (now >= glanceUntil) {
        looking = true;
        acrossSince = faceSince = 0;
        setAim(0);
        if (now > glanceNext && now - lastInput > 6000) {
          // A small real glance: up, or up and to his side (the in-between frames the video has).
          setAim(nearestSoft(Math.random() < 0.5 ? -Math.PI / 2 : (205 * Math.PI) / 180, 0.45));
          glanceUntil = now + 1200;
          glanceNext = now + 8000 + Math.random() * 6000;
        }
      }

      // Travel the route: gather speed, then ease into the pose. A new aim on the way keeps the speed.
      if (path.length) {
        const want = Math.min(PACE.max, PACE.from + path.length * PACE.per);
        pace += (want - pace) * (1 - Math.exp(-dt / PACE.ease));
        stepAcc += (Math.max(PACE.from, pace) * dt) / 1000;
        while (path.length && stepAcc >= 1) {
          stepAcc -= 1;
          // Skip frames that haven't arrived yet; stop on the next one that has.
          let n = path.shift()!;
          while (!has(n) && path.length) n = path.shift()!;
          if (has(n)) at = n;
        }
      }
      if (!path.length) stepAcc = pace = 0;

      // Blink only while looking at you; otherwise try again a little later.
      if (blinkStart < 0 && now > blinkAt) {
        if (at === 0 && aim === 0 && blink.length === 2) blinkStart = now;
        else blinkAt = now + 1500;
      }
      let f = img[at] ?? img[0];
      if (at === 0 && blinkStart >= 0) {
        const bt = now - blinkStart;
        if (bt < 60) f = blink[0];
        else if (bt < 140) f = blink[1];
        else if (bt < 210) f = blink[0];
        else {
          blinkStart = -1;
          blinkAt = now + 2600 + Math.random() * 3400;
        }
      } else if (at !== 0) blinkStart = -1;
      const fine = at !== 0 && !path.length && !small ? fineOnes.get(at) : undefined;
      if (fine) paint(fine);
      else if (f) paint(f);
      if (!path.length && settled !== at) settle((settled = at));
      if (path.length) settled = -1;

      if (path.length || (acrossSince && now - acrossSince < GAP_WAIT + 50) || (faceSince && !looking) || blinkStart >= 0 || now < glanceUntil) kick();
      else wake(); // sleep until the next blink or glance (or the next pointer move)
    };
    let sleeper = 0;
    const kick = () => {
      window.clearTimeout(sleeper);
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      window.clearTimeout(sleeper);
      last = 0;
      const now = performance.now();
      const next = Math.min(blinkAt, !pointer && !bench.get().look && !bench.get().lookAt ? Math.max(glanceNext, lastInput + 6000) : Infinity, glanceUntil > now ? glanceUntil : Infinity);
      sleeper = window.setTimeout(kick, Math.max(16, next - now));
    };

    // --- input -------------------------------------------------------------------------------
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pointer = { x: e.clientX, y: e.clientY };
      lastInput = performance.now();
      loadFrames();
      kick();
    };
    const onLeave = () => {
      pointer = null;
      glanceUntil = 0;
      lastInput = performance.now();
      kick();
    };
    const hero = el.closest("section") ?? document.body;
    const onTouch = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      loadFrames();
      window.clearTimeout(release);
      pointer = { x: e.clientX, y: e.clientY };
      lastInput = performance.now();
      kick();
    };
    const onTouchEnd = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      window.clearTimeout(release);
      release = window.setTimeout(onLeave, 900);
    };

    // --- loading -----------------------------------------------------------------------------
    // All direction frames at once (the light ones), as soon as a mouse moves or the page has
    // settled. They decode off the main thread, and he starts turning when they are all in:
    // turning through a half-loaded set skipped the missing frames, which looked like a snap.
    let requested = false;
    let startTimer = 0;
    const loadFrames = () => {
      if (requested) return;
      requested = true;
      window.clearTimeout(startTimer);
      Promise.all(
        character.frames.map((f, i) =>
          load(f.src).then((fr) => {
            if (!fr) return;
            if (!alive) return fr.bmp.close();
            img[i + 1] = fr;
          }),
        ),
      ).then(() => {
        ready = true;
        if (alive) kick();
      });
    };

    load(character.center).then((fr) => {
      if (!fr || !alive) return;
      img[0] = fr;
      size();
      paint(fr, true);
      Promise.all(character.blink.map(load)).then((b) => {
        if (alive && b.every(Boolean)) blink = b as Frame[];
      });
      if (fine) startTimer = window.setTimeout(loadFrames, 900);
      kick();
    });

    const ro = new ResizeObserver(() => size());
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        last = 0;
        kick();
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        window.clearTimeout(sleeper);
      }
    });
    io.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    let lastLook = bench.get().look;
    let lastAt = bench.get().lookAt;
    const offBench = bench.subscribe((s) => {
      const tiny = s.crane >= CARD_THERE;
      if (tiny !== small) {
        small = tiny;
        settled = -1;
        size();
      }
      if (s.look !== lastLook || s.lookAt !== lastAt) {
        lastLook = s.look;
        lastAt = s.lookAt;
        lastInput = performance.now();
        if (!away()) loadFrames();
      }
      // The page moved him, or what he's watching: look again.
      scrolledAt = performance.now();
      kick();
    });
    hero.addEventListener("pointerdown", onTouch, { passive: true });
    hero.addEventListener("pointermove", onTouch, { passive: true });
    hero.addEventListener("pointerup", onTouchEnd);
    hero.addEventListener("pointercancel", onTouchEnd);

    return () => {
      alive = false;
      window.clearTimeout(fineTimer);
      [...img, ...blink, ...fineOnes.values()].forEach((f) => f?.bmp.close());
      cancelAnimationFrame(raf);
      window.clearTimeout(sleeper);
      window.clearTimeout(release);
      window.clearTimeout(startTimer);
      ro.disconnect();
      io.disconnect();
      offBench();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
      hero.removeEventListener("pointerdown", onTouch);
      hero.removeEventListener("pointermove", onTouch);
      hero.removeEventListener("pointerup", onTouchEnd);
      hero.removeEventListener("pointercancel", onTouchEnd);
    };
  }, []);

  return (
    <div ref={box} className="hero-character relative h-full w-full">
      {/* The centre frame, from the first paint (also what reduced motion and no-JS see). */}
      {/* unoptimized: the canvas draws this very file, so it must not be re-encoded under another URL.
          priority: it is the hero's main image, so it gets a preload tag in the head. */}
      <NextImage src={character.center} alt={alt} fill priority unoptimized sizes="(max-width: 768px) 90vw, 40vw" className="hero-still object-cover object-bottom" />
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
    </div>
  );
}
