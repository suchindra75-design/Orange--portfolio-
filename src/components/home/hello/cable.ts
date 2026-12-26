/**
 * THE CABLE (HowIBuild.tsx). A rope of points under gravity (Verlet), hung from the section's right
 * edge, with the plug on its free end. The plug can be dragged, thrown, or sent to the socket; near
 * the socket it snaps home. Runs only while the section is on screen, and rests when it is still.
 */
export type Cable = { plug(on: boolean): void; toggle(): void; run(on: boolean): void; dispose(): void };

const N = 18;
const REACH = 64; // how near the socket the plug snaps in

export function hangCable(root: HTMLElement, o: { still: boolean; onPlug: (on: boolean) => void; onTouch: () => void }): Cable {
  const plug = root.querySelector<HTMLElement>("[data-plug]")!;
  const socket = root.querySelector<HTMLElement>("[data-socket]")!;
  const paths = Array.from(root.querySelectorAll<SVGPathElement>("[data-cable]"));
  const pts = Array.from({ length: N }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
  let w = 0;
  let home = { x: 0, y: 0 }; // the plug's place in the socket
  let hang = { x: 0, y: 0 }; // where the cable leaves the right edge
  let seg = 10;
  let skip = 2; // points hidden inside the plug
  let on = false;
  let held: { id: number; dx: number; dy: number; x: number; y: number; x0: number; y0: number; moved: boolean } | null = null;
  let flight: { x: number; y: number; t: number } | null = null;
  let raf = 0;
  let seen = false;
  let calm = 0;
  let last = 0; // time of the last frame
  let owed = 0; // steps still to run
  let skipClick = false;

  const measure = (reset: boolean) => {
    const r = root.getBoundingClientRect();
    const s = socket.getBoundingClientRect();
    const old = w;
    w = r.width;
    home = { x: s.right - r.left - 9, y: s.top - r.top + s.height / 2 };
    hang = { x: w + 24, y: home.y - Math.min(150, w * 0.18) };
    const rest = { x: Math.min(w - 170, Math.max(home.x + Math.min(330, w * 0.36), home.x + 80)), y: home.y + 34 };
    seg = (Math.hypot(hang.x - home.x, hang.y - home.y) * 1.07) / (N - 1);
    skip = Math.min(N - 3, Math.ceil(76 / seg));
    if (reset || Math.abs(old - w) > 2) {
      pts.forEach((p, i) => {
        const k = i / (N - 1);
        const end = on ? home : rest;
        p.x = p.px = hang.x + (end.x - hang.x) * k;
        p.y = p.py = hang.y + (end.y - hang.y) * k + Math.sin(k * Math.PI) * 70;
      });
      if (o.still) for (let i = 0; i < 260; i++) step();
    }
    draw();
    wake();
  };

  const floor = () => home.y + 88; // an unplugged plug lies on an unseen bench, never over the steps
  const step = () => {
    const last = N - 1;
    for (let i = 1; i < N; i++) {
      const p = pts[i];
      const vx = (p.x - p.px) * 0.985;
      const vy = (p.y - p.py) * 0.985;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + (i === last ? 0.62 : 0.5);
    }
    for (let k = 0; k < 14; k++) {
      pts[0].x = hang.x;
      pts[0].y = hang.y;
      if (held) Object.assign(pts[last], { x: held.x, y: held.y });
      else if (flight) Object.assign(pts[last], { x: flight.x, y: flight.y });
      else if (on) Object.assign(pts[last], home);
      for (let i = 0; i < last; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d <= seg) continue; // a cable pulls, it never pushes
        const f = (d - seg) / d / 2;
        a.x += dx * f;
        a.y += dy * f;
        b.x -= dx * f;
        b.y -= dy * f;
      }
      for (let i = 1; i < N; i++) {
        const p = pts[i];
        if (p.y > floor()) {
          p.y = floor();
          p.px += (p.x - p.px) * 0.3;
        }
      }
      // Plugged in, the cable leaves the plug straight before it sags.
      if (on && !held && !flight) for (let i = last - 1; i > 0 && (last - i) * seg < 96 + seg; i--) Object.assign(pts[i], { x: home.x + (last - i) * seg, y: home.y });
      // The cable comes from the right, so it never folds back past the plug.
      for (let i = last - 1; i >= last - skip; i--) pts[i].x = Math.max(pts[i].x, pts[i + 1].x + seg * 0.8);
      const e = pts[last];
      if (!held && !flight && !on) e.x = Math.max(home.x + 74, Math.min(w - 96, e.x));
    }
  };

  const draw = () => {
    const e = pts[N - 1];
    const b = pts[N - 1 - skip];
    // The plug faces left, into the socket, and leans with the pull of its cable.
    const lean = on && !held ? 0 : Math.max(-38, Math.min(38, (Math.atan2(b.y - e.y, Math.max(24, b.x - e.x)) * 180) / Math.PI));
    plug.style.transform = `translate3d(${e.x.toFixed(1)}px, ${(e.y - 26).toFixed(1)}px, 0) rotate(${lean.toFixed(1)}deg)`;
    const a = (lean * Math.PI) / 180;
    const tail = { x: e.x + Math.cos(a) * 72, y: e.y + Math.sin(a) * 72 };
    const line = pts.slice(0, N - skip);
    let d = `M${line[0].x.toFixed(1)} ${line[0].y.toFixed(1)}`;
    for (let i = 1; i < line.length - 1; i++) d += `Q${line[i].x.toFixed(1)} ${line[i].y.toFixed(1)} ${((line[i].x + line[i + 1].x) / 2).toFixed(1)} ${((line[i].y + line[i + 1].y) / 2).toFixed(1)}`;
    d += `Q${(tail.x + Math.cos(a) * 34).toFixed(1)} ${(tail.y + Math.sin(a) * 34).toFixed(1)} ${tail.x.toFixed(1)} ${tail.y.toFixed(1)}`;
    paths.forEach((p) => p.setAttribute("d", d));
  };

  const set = (v: boolean) => {
    if (on === v) return;
    on = v;
    o.onPlug(v);
  };
  // Fixed steps of 1/60 s, however fast the screen draws: the same swing at 30, 60 or 120 Hz.
  const tick = () => {
    if (flight) {
      flight.t = Math.min(1, flight.t + 1 / 26);
      const k = flight.t * flight.t * (3 - 2 * flight.t);
      flight.x += (home.x - flight.x) * k;
      flight.y += (home.y - flight.y) * k;
      if (flight.t === 1) {
        flight = null;
        set(true);
      }
    }
    step();
    const moving = pts.reduce((m, p) => Math.max(m, Math.abs(p.x - p.px) + Math.abs(p.y - p.py)), 0);
    calm = moving < 0.55 && !held && !flight ? calm + 1 : 0;
  };
  const frame = (ms: number) => {
    raf = 0;
    owed = Math.min(6, owed + (last ? (ms - last) / (1000 / 60) : 1));
    last = ms;
    if (owed >= 0.95) {
      for (; owed >= 0.95; owed--) tick();
      draw();
    }
    if (seen && calm < 40) raf = requestAnimationFrame(frame);
    else last = owed = 0;
  };
  const wake = () => {
    calm = 0;
    if (!raf && seen && !o.still) raf = requestAnimationFrame(frame);
  };

  const send = (v: boolean) => {
    if (o.still) {
      set(v);
      measure(true);
      return;
    }
    if (v && !on) flight = { x: pts[N - 1].x, y: pts[N - 1].y, t: 0 };
    if (!v && on) {
      set(false);
      const e = pts[N - 1];
      e.px = e.x - 13; // a tug to the right
      e.py = e.y + 5;
    }
    wake();
  };

  const at = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: PointerEvent) => {
    if (o.still || (e.pointerType === "mouse" && e.button)) return;
    o.onTouch();
    const p = at(e);
    const end = pts[N - 1];
    flight = null;
    held = { id: e.pointerId, dx: end.x - p.x, dy: end.y - p.y, x: end.x, y: end.y, x0: p.x, y0: p.y, moved: false };
    plug.setPointerCapture(e.pointerId);
    plug.setAttribute("data-held", "");
    wake();
  };
  const move = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    const p = at(e);
    if (!held.moved && Math.hypot(p.x - held.x0, p.y - held.y0) < 6) return;
    held.moved = true;
    const max = seg * (N - 1) * 1.05;
    let x = p.x + held.dx;
    let y = p.y + held.dy;
    const d = Math.hypot(x - hang.x, y - hang.y);
    if (d > max) {
      x = hang.x + ((x - hang.x) / d) * max;
      y = hang.y + ((y - hang.y) / d) * max;
    }
    const gap = Math.hypot(x - home.x, y - home.y);
    if (gap < (on ? 26 : REACH)) {
      x = home.x;
      y = home.y;
      set(true);
    } else set(false);
    held.x = x;
    held.y = y;
    wake();
  };
  const up = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    skipClick = held.moved;
    window.setTimeout(() => (skipClick = false), 60); // touch drags end without a click
    held = null;
    plug.removeAttribute("data-held");
    wake();
  };
  // The click that ends a drag is not a press of the button.
  const click = (e: MouseEvent) => {
    if (!skipClick) return;
    skipClick = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  plug.addEventListener("pointerdown", down);
  plug.addEventListener("pointermove", move);
  plug.addEventListener("pointerup", up);
  plug.addEventListener("pointercancel", up);
  plug.addEventListener("click", click, true);
  const ro = new ResizeObserver(() => measure(false));
  ro.observe(root);
  measure(true);

  return {
    plug: send,
    toggle: () => {
      o.onTouch();
      send(!on);
    },
    run(v) {
      seen = v;
      if (v) wake();
      else {
        cancelAnimationFrame(raf);
        raf = last = owed = 0;
      }
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      plug.removeEventListener("pointerdown", down);
      plug.removeEventListener("pointermove", move);
      plug.removeEventListener("pointerup", up);
      plug.removeEventListener("pointercancel", up);
      plug.removeEventListener("click", click, true);
    },
  };
}
