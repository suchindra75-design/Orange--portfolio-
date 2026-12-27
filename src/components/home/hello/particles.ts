import { chip } from "@/lib/chip";
import { breathe } from "@/lib/idle";

/**
 * THE DOTS (IdeaStage.tsx): one draw call of coloured points that gather into a picture, fly from
 * one picture to the next, and part around the cursor. Every position is worked out on the
 * graphics chip, so tens of thousands of dots cost the page almost nothing.
 */
export type Picture = { xy: Float32Array; rgb: Float32Array };
export type Dots = {
  setPair(a: Picture, b: Picture): void;
  resize(): void;
  /** t: a → b, 0…1. loose: 1 = adrift all over the stage, 0 = gathered. push: the cursor's strength. */
  draw(s: { time: number; t: number; loose: number; mx: number; my: number; push: number; box: [number, number, number]; words: [number, number, number, number] }): void;
  dispose(): void;
};

const VERT = `
attribute vec2 a; attribute vec2 b; attribute vec3 ca; attribute vec3 cb; attribute vec4 r;
uniform vec2 res; uniform vec4 words; uniform vec3 box; uniform vec3 mouse; uniform float time, t, loose, size;
varying vec3 col; varying float soft;
void main() {
  float k = clamp(t * 1.55 - r.x * .55, 0., 1.);
  k = k * k * (3. - 2. * k);
  vec2 p = mix(a, b, k) * box.z + box.xy;
  float fly = sin(3.14159 * k);
  float ang = r.y * 6.2832 + k * 3.2;
  p += vec2(cos(ang), sin(ang) - .35) * fly * box.z * (.12 + .5 * r.z);
  p += vec2(sin(time * .9 + r.y * 40.), cos(time * .8 + r.z * 40.)) * .8;
  vec2 far = vec2(fract(r.y * 7.13 + time * .004 * (r.x - .3)), r.z) * res * 1.1 - res * .05;
  far += vec2(sin(time * .5 + r.x * 30.), cos(time * .4 + r.w * 30.)) * 14.;
  float l = clamp(loose * 1.5 - r.w * .5, 0., 1.);
  l = l * l * (3. - 2. * l);
  p = mix(p, far, l);
  vec2 d = p - mouse.xy;
  float reach = 92.;
  float f = exp(-dot(d, d) / (reach * reach)) * mouse.z;
  p += normalize(d + .001) * f * (46. + 50. * r.x);
  float away = max(l, fly);
  gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
  gl_PointSize = size * mix(1., .55 + r.x * .9, away) * (1. + f * .5);
  col = mix(mix(ca, cb, k), mix(vec3(.93, .33, .09), vec3(1., .85, .63), r.x), max(l * .9, fly * .55));
  // Adrift, two dots in three are out; and none crosses the headline.
  soft = mix(1., step(.64, r.z) * (.45 + .5 * r.x), l);
  vec2 q = abs(p - (words.xy + words.zw) * .5) - (words.zw - words.xy) * .5;
  float clear = length(max(q, 0.));
  soft *= mix(1., smoothstep(0., 210., clear + 40. * r.y), away);
}`;
const FRAG = `
precision mediump float; varying vec3 col; varying float soft;
void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .36, d) * soft; gl_FragColor = vec4(col * a, a); }`;

export async function createDots(canvas: HTMLCanvasElement, n: number, dpr: (w: number, h: number) => number): Promise<Dots | null> {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: chip() });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  // Asking for the result makes the page wait for the compiler: let it finish in its own time first.
  const done = gl.getExtension("KHR_parallel_shader_compile")?.COMPLETION_STATUS_KHR;
  await breathe();
  for (let i = 0; done && i < 60 && !gl.getProgramParameter(prog, done); i++) await new Promise((r) => setTimeout(r, 16));
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const bufs = new Map<string, WebGLBuffer>();
  const put = (name: string, data: Float32Array, k: number) => {
    let buf = bufs.get(name);
    if (!buf) bufs.set(name, (buf = gl.createBuffer()!));
    const at = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, k, gl.FLOAT, false, 0, 0);
  };
  const rnd = new Float32Array(n * 4);
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  put("r", rnd, 4);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const U = { res: u("res"), box: u("box"), words: u("words"), mouse: u("mouse"), time: u("time"), t: u("t"), loose: u("loose"), size: u("size") };
  let w = 1;
  let h = 1;
  let ratio = 1;
  return {
    setPair(a, b) {
      put("a", a.xy, 2);
      put("ca", a.rgb, 3);
      put("b", b.xy, 2);
      put("cb", b.rgb, 3);
    },
    resize() {
      w = canvas.clientWidth || 1;
      h = canvas.clientHeight || 1;
      ratio = dpr(w, h);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(s) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.res, w, h);
      gl.uniform3f(U.box, s.box[0], s.box[1], s.box[2]);
      gl.uniform4f(U.words, s.words[0], s.words[1], s.words[2], s.words[3]);
      gl.uniform3f(U.mouse, s.mx, s.my, s.push);
      gl.uniform1f(U.time, s.time);
      gl.uniform1f(U.t, s.t);
      gl.uniform1f(U.loose, s.loose);
      // A dot is as wide as the picture's own spacing, so a gathered picture closes up.
      gl.uniform1f(U.size, Math.max(1.6, (s.box[2] / Math.sqrt(n)) * 1.62) * ratio);
      gl.drawArrays(gl.POINTS, 0, n);
    },
    dispose() {
      bufs.forEach((b) => gl.deleteBuffer(b));
      gl.deleteProgram(prog);
    },
  };
}

/** Spread n dots over whatever is drawn on a canvas. Positions are centred, in units of its width. */
async function sample(c: HTMLCanvasElement, n: number): Promise<Picture> {
  const { width: w, height: h } = c;
  const d = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  await breathe();
  const all = new Uint32Array(w * h);
  let count = 0;
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 150) all[count++] = i;
  const ink = all.subarray(0, count);
  // Shuffled, so which dot goes where has no pattern, then dealt evenly over the picture.
  for (let i = ink.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const k = ink[i];
    ink[i] = ink[j];
    ink[j] = k;
  }
  await breathe();
  const xy = new Float32Array(n * 2);
  const rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = ink[i % ink.length];
    const extra = i < ink.length ? 0.5 : Math.random();
    xy[i * 2] = ((p % w) + extra) / w - 0.5;
    xy[i * 2 + 1] = (Math.floor(p / w) + extra - h / 2) / w;
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = d[p * 4 + k] / 255;
  }
  return { xy, rgb };
}

/** A picture from the bench, as dots. `n` dots over its own pixels, about one each. */
export async function pictureOf(src: string, n: number): Promise<Picture> {
  const img = new Image();
  img.src = src;
  await img.decode();
  await breathe();
  const c = document.createElement("canvas");
  c.width = Math.round(Math.sqrt(n / 0.62 / (img.naturalHeight / img.naturalWidth)));
  c.height = Math.round((c.width * img.naturalHeight) / img.naturalWidth);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  return sample(c, n);
}

/** The idea: a light bulb, drawn here, lit from its filament. */
export async function bulb(n: number): Promise<Picture> {
  const s = Math.round(Math.sqrt(n / 0.24));
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.scale(s / 100, s / 100);
  const glow = g.createRadialGradient(50, 40, 2, 50, 40, 29);
  glow.addColorStop(0, "#fff6e4");
  glow.addColorStop(0.4, "#ffc27a");
  glow.addColorStop(1, "#ee5418");
  g.fillStyle = glow;
  g.beginPath();
  g.arc(50, 38, 25, Math.PI * 0.8, Math.PI * 0.2);
  g.bezierCurveTo(64, 60, 61, 63, 60.5, 69);
  g.lineTo(39.5, 69);
  g.bezierCurveTo(39, 63, 36, 60, 29.8, 52.7);
  g.fill();
  g.strokeStyle = "#7a1f04";
  g.lineWidth = 1.5;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(45, 68);
  g.lineTo(42, 45);
  g.lineTo(46, 39);
  g.lineTo(50, 45);
  g.lineTo(54, 39);
  g.lineTo(58, 45);
  g.lineTo(55, 68);
  g.stroke();
  g.fillStyle = "#d8c7b0";
  for (const [y, w] of [[71, 20], [75.6, 20], [80.2, 17]]) g.fillRect(50 - w / 2, y, w, 3.2);
  g.fillRect(45.5, 84.6, 9, 2.6);
  g.strokeStyle = "#ffb26b";
  g.lineWidth = 2;
  g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.94 + (i / 8) * 1.12);
    g.beginPath();
    g.moveTo(50 + Math.cos(a) * 31, 38 + Math.sin(a) * 31);
    g.lineTo(50 + Math.cos(a) * 36.5, 38 + Math.sin(a) * 36.5);
    g.stroke();
  }
  return sample(c, n);
}
