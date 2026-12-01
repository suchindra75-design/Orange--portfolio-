/*
 * THE INK: a small real-time fluid (stable fluids, in WebGL2, no library) for the footer.
 *
 * Three fields move together on the GPU:
 *   velocity   the water: pushed by the pointer, kept swirling by vorticity, made
 *              incompressible by a pressure solve each frame
 *   dye        colour poured in where the pointer moves (premultiplied: rgb × amount, and the
 *              amount), carried by the water, mixing as it goes, fading slowly
 *   map        for every pixel, how far the name has been dragged from where it was printed;
 *              carried by the water too, and always easing back to zero, so the letters smear
 *              and swirl when stirred and then pull themselves back together
 *
 * The name itself is a texture (2D canvas text), read through the map at display time.
 * If WebGL2 or float render targets are missing, createInk returns null and the footer keeps
 * its plain printed name.
 */

const VERT = `#version 300 es
in vec2 aPos;
uniform vec2 texel;
out vec2 vUv, vL, vR, vT, vB;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vL = vUv - vec2(texel.x, 0.0);
  vR = vUv + vec2(texel.x, 0.0);
  vT = vUv + vec2(0.0, texel.y);
  vB = vUv - vec2(0.0, texel.y);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv, vL, vR, vT, vB;
out vec4 o;
`;

const FRAG = {
  splat: `${HEAD}
uniform sampler2D uTarget;
uniform float aspect, radius;
uniform vec4 color;
uniform vec2 point;
void main() {
  vec2 p = vUv - point;
  p.x *= aspect;
  o = texture(uTarget, vUv) + exp(-dot(p, p) / radius) * color;
}`,
  advect: `${HEAD}
uniform sampler2D uVelocity, uSource;
uniform vec2 texel;
uniform float dt, dissipation;
void main() {
  vec2 coord = vUv - dt * texture(uVelocity, vUv).xy * texel;
  o = texture(uSource, coord) / (1.0 + dissipation * dt);
}`,
  advectMap: `${HEAD}
uniform sampler2D uVelocity, uMap;
uniform vec2 texel;
uniform float dt, relax;
void main() {
  vec2 coord = vUv - dt * texture(uVelocity, vUv).xy * texel;
  vec2 d = texture(uMap, coord).xy + (coord - vUv);
  o = vec4(d * max(0.0, 1.0 - relax * dt), 0.0, 1.0);
}`,
  divergence: `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).x, R = texture(uVelocity, vR).x;
  float T = texture(uVelocity, vT).y, B = texture(uVelocity, vB).y;
  vec2 C = texture(uVelocity, vUv).xy;
  if (vL.x < 0.0) L = -C.x;
  if (vR.x > 1.0) R = -C.x;
  if (vT.y > 1.0) T = -C.y;
  if (vB.y < 0.0) B = -C.y;
  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`,
  curl: `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).y, R = texture(uVelocity, vR).y;
  float T = texture(uVelocity, vT).x, B = texture(uVelocity, vB).x;
  o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}`,
  vorticity: `${HEAD}
uniform sampler2D uVelocity, uCurl;
uniform float curl, dt;
void main() {
  float L = texture(uCurl, vL).x, R = texture(uCurl, vR).x;
  float T = texture(uCurl, vT).x, B = texture(uCurl, vB).x;
  float C = texture(uCurl, vUv).x;
  vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f /= length(f) + 0.0001;
  f *= curl * C;
  f.y *= -1.0;
  o = vec4(clamp(texture(uVelocity, vUv).xy + f * dt, -1000.0, 1000.0), 0.0, 1.0);
}`,
  scale: `${HEAD}
uniform sampler2D uTarget;
uniform float value;
void main() { o = value * texture(uTarget, vUv); }`,
  pressure: `${HEAD}
uniform sampler2D uPressure, uDivergence;
void main() {
  float L = texture(uPressure, vL).x, R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x, B = texture(uPressure, vB).x;
  o = vec4((L + R + B + T - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`,
  gradient: `${HEAD}
uniform sampler2D uPressure, uVelocity;
void main() {
  float L = texture(uPressure, vL).x, R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x, B = texture(uPressure, vB).x;
  o = vec4(texture(uVelocity, vUv).xy - vec2(R - L, T - B), 0.0, 1.0);
}`,
  display: `${HEAD}
uniform sampler2D uDye, uMap, uName;
uniform vec3 bg, nameCol;
void main() {
  vec2 d = texture(uMap, vUv).xy;
  // A touch of split where the name is dragged hardest, like wet ink pulling apart.
  float pull = clamp(length(d) * 40.0, 0.0, 1.0);
  float n = texture(uName, vUv + d).a;
  float n2 = texture(uName, vUv + d * 1.18).a;
  vec3 c = mix(bg, nameCol, max(n, n2 * 0.55 * pull));
  vec4 dye = texture(uDye, vUv);
  float a = clamp(dye.a, 0.0, 1.0);
  c = mix(c, dye.rgb / max(dye.a, 0.001), smoothstep(0.0, 0.8, a));
  o = vec4(c, 1.0);
}`,
};

type Prog = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };
type Target = { t: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
type Double = { read: Target; write: Target; swap(): void };

export type InkColors = { bg: string; name: string };
export type RGB = [number, number, number];
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;

export type Ink = {
  /** Re-measure the canvas and rebuild the fields (call on resize). */
  resize(): void;
  /** Redraw the name texture (call when the name or its font changes). */
  setName(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): void;
  /** A stroke: the pointer moved from (x, y) by (dx, dy), all in 0…1 of the canvas (y down),
   *  pouring `color` (or nothing, for a current that only moves the water). */
  stir(x: number, y: number, dx: number, dy: number, strength?: number, color?: RGB | null): void;
  /** A splash: `color` thrown out in every direction from (x, y). */
  splash(x: number, y: number, power?: number, color?: RGB): void;
  /** Advance the water by dt seconds and draw. */
  frame(dt: number): void;
  dispose(): void;
};

export function createInk(canvas: HTMLCanvasElement, colors: InkColors): Ink | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "high-performance" });
  if (!gl || gl.isContextLost() || !gl.getExtension("EXT_color_buffer_float")) return null;
  gl.getExtension("OES_texture_float_linear");

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  let vs: WebGLShader;
  const progs = {} as Record<keyof typeof FRAG, Prog>;
  try {
    vs = shader(gl.VERTEX_SHADER, VERT);
    for (const k of Object.keys(FRAG) as (keyof typeof FRAG)[]) {
      const p = gl.createProgram()!;
      gl.attachShader(p, vs);
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FRAG[k]));
      gl.bindAttribLocation(p, 0, "aPos");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      const cache = new Map<string, WebGLUniformLocation | null>();
      progs[k] = {
        p,
        u: (n) => {
          if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n));
          return cache.get(n)!;
        },
      };
    }
  } catch (err) {
    if (process.env.NODE_ENV !== "production") console.warn("[ink] showing the printed name instead:", err);
    return null;
  }

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const made: Target[] = [];
  const target = (w: number, h: number): Target => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const out = { t, fb, w, h };
    made.push(out);
    return out;
  };
  const double = (w: number, h: number): Double => {
    const d = {
      read: target(w, h),
      write: target(w, h),
      swap() {
        [d.read, d.write] = [d.write, d.read];
      },
    };
    return d;
  };

  let vel: Double, dye: Double, map: Double, pressure: Double, div: Target, curl: Target;
  let simTexel: [number, number] = [0, 0];
  let dyeTexel: [number, number] = [0, 0];
  let aspect = 1;

  const name = gl.createTexture()!;
  const nameCanvas = document.createElement("canvas");
  let drawName: ((ctx: CanvasRenderingContext2D, w: number, h: number) => void) | null = null;
  const uploadName = () => {
    nameCanvas.width = canvas.width;
    nameCanvas.height = canvas.height;
    const ctx = nameCanvas.getContext("2d")!;
    ctx.clearRect(0, 0, nameCanvas.width, nameCanvas.height);
    drawName?.(ctx, nameCanvas.width, nameCanvas.height);
    gl.bindTexture(gl.TEXTURE_2D, name);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nameCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  const build = () => {
    for (const t of made.splice(0)) {
      gl.deleteTexture(t.t);
      gl.deleteFramebuffer(t.fb);
    }
    aspect = canvas.width / Math.max(1, canvas.height);
    const res = (short: number) => (aspect >= 1 ? [Math.round(short * aspect), short] : [short, Math.round(short / aspect)]);
    const [sw, sh] = res(128);
    const [dw, dh] = res(Math.min(720, Math.max(256, Math.round(Math.min(canvas.width, canvas.height) * 0.7))));
    vel = double(sw, sh);
    pressure = double(sw, sh);
    div = target(sw, sh);
    curl = target(sw, sh);
    dye = double(dw, dh);
    map = double(dw, dh);
    simTexel = [1 / sw, 1 / sh];
    dyeTexel = [1 / dw, 1 / dh];
  };

  const program = (k: keyof typeof FRAG, texel: [number, number]) => {
    const pr = progs[k];
    gl.useProgram(pr.p);
    gl.uniform2f(pr.u("texel"), texel[0], texel[1]);
    return pr;
  };
  let unit = 0;
  const bind = (pr: Prog, uniform: string, t: Target | WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, "t" in (t as Target) ? (t as Target).t : (t as WebGLTexture));
    gl.uniform1i(pr.u(uniform), unit++);
  };
  const draw = (to: Target | null) => {
    if (to) {
      gl.viewport(0, 0, to.w, to.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    } else {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    unit = 0;
  };

  const splat = (field: Double, texel: [number, number], x: number, y: number, c: [number, number, number, number], radius: number) => {
    const pr = program("splat", texel);
    bind(pr, "uTarget", field.read);
    gl.uniform1f(pr.u("aspect"), aspect);
    gl.uniform2f(pr.u("point"), x, 1 - y);
    gl.uniform4f(pr.u("color"), c[0], c[1], c[2], c[3]);
    gl.uniform1f(pr.u("radius"), aspect > 1 ? radius * aspect : radius);
    draw(field.write);
    field.swap();
  };

  const C = { bg: rgb(colors.bg), name: rgb(colors.name) };
  const INKY = rgb("#140F0B");

  const ink: Ink = {
    resize() {
      build();
      uploadName();
    },
    setName(fn) {
      drawName = fn;
      uploadName();
    },
    stir(x, y, dx, dy, strength = 1, color = INKY) {
      const f = 5200 * strength;
      splat(vel, simTexel, x, y, [dx * f * (aspect < 1 ? aspect : 1), -dy * f, 0, 0], 0.0028);
      if (!color) return;
      const a = Math.min(0.7, Math.hypot(dx, dy) * 26) * strength;
      splat(dye, dyeTexel, x, y, [color[0] * a, color[1] * a, color[2] * a, a], 0.0016);
    },
    splash(x, y, power = 1, color = INKY) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + Math.random() * 0.6;
        const s = (0.6 + Math.random() * 0.6) * power;
        splat(vel, simTexel, x, y, [Math.cos(a) * 900 * s, Math.sin(a) * 900 * s, 0, 0], 0.006);
      }
      const a = 0.85 * Math.min(1, power);
      splat(dye, dyeTexel, x, y, [color[0] * a, color[1] * a, color[2] * a, a], 0.0032);
    },
    frame(dt) {
      gl.disable(gl.BLEND);
      let pr = program("curl", simTexel);
      bind(pr, "uVelocity", vel.read);
      draw(curl);

      pr = program("vorticity", simTexel);
      bind(pr, "uVelocity", vel.read);
      bind(pr, "uCurl", curl);
      gl.uniform1f(pr.u("curl"), 22);
      gl.uniform1f(pr.u("dt"), dt);
      draw(vel.write);
      vel.swap();

      pr = program("divergence", simTexel);
      bind(pr, "uVelocity", vel.read);
      draw(div);

      pr = program("scale", simTexel);
      bind(pr, "uTarget", pressure.read);
      gl.uniform1f(pr.u("value"), 0.8);
      draw(pressure.write);
      pressure.swap();

      pr = program("pressure", simTexel);
      for (let i = 0; i < 20; i++) {
        bind(pr, "uPressure", pressure.read);
        bind(pr, "uDivergence", div);
        draw(pressure.write);
        pressure.swap();
      }

      pr = program("gradient", simTexel);
      bind(pr, "uPressure", pressure.read);
      bind(pr, "uVelocity", vel.read);
      draw(vel.write);
      vel.swap();

      pr = program("advect", simTexel);
      bind(pr, "uVelocity", vel.read);
      bind(pr, "uSource", vel.read);
      gl.uniform1f(pr.u("dt"), dt);
      gl.uniform1f(pr.u("dissipation"), 0.35);
      draw(vel.write);
      vel.swap();

      pr = program("advect", simTexel);
      bind(pr, "uVelocity", vel.read);
      bind(pr, "uSource", dye.read);
      gl.uniform1f(pr.u("dt"), dt);
      gl.uniform1f(pr.u("dissipation"), 0.95);
      draw(dye.write);
      dye.swap();

      pr = program("advectMap", simTexel);
      bind(pr, "uVelocity", vel.read);
      bind(pr, "uMap", map.read);
      gl.uniform1f(pr.u("dt"), dt);
      gl.uniform1f(pr.u("relax"), 2.1);
      draw(map.write);
      map.swap();

      pr = program("display", dyeTexel);
      bind(pr, "uDye", dye.read);
      bind(pr, "uMap", map.read);
      bind(pr, "uName", name);
      gl.uniform3f(pr.u("bg"), ...C.bg);
      gl.uniform3f(pr.u("nameCol"), ...C.name);
      draw(null);
    },
    dispose() {
      for (const t of made.splice(0)) {
        gl.deleteTexture(t.t);
        gl.deleteFramebuffer(t.fb);
      }
      gl.deleteTexture(name);
      gl.deleteBuffer(quad);
      Object.values(progs).forEach((p) => gl.deleteProgram(p.p));
      // The context itself is kept: a remount of the same canvas gets it back, alive.
    },
  };
  ink.resize();
  return ink;
}
