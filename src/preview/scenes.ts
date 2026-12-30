// Draws the scene of a brand into an element. The nearest parent with data-scene names it and holds its colors.
import { fields, vertex, type FieldName } from "./shaders.ts";

export type Draw = (t: number) => void;
export const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();
const RAMP = " .:-=+*#%@";
const within = (el: Element) => el.closest("[data-scene]") as HTMLElement;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const canvasIn = (el: HTMLElement) => {
  const c = el.appendChild(document.createElement("canvas"));
  c.ariaHidden = "true";
  return c;
};
// Clears the canvas at its size on the page and returns that size.
export const ready = (c: HTMLCanvasElement, g: CanvasRenderingContext2D, ratio = Math.min(2, devicePixelRatio)): [number, number] => {
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio); }
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  return [w, h];
};
export const pen = (c: HTMLCanvasElement) => c.getContext("2d") as CanvasRenderingContext2D;

// One GPU canvas draws every scene; the result is copied to where it is shown.
export const screen = document.createElement("canvas");
const gl = screen.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: true });
const programs = new Map<string, WebGLProgram>();
export function shade(name: string, source: string, colors: string[], w: number, h: number, t: number): boolean {
  if (!gl) return false;
  let program = programs.get(name);
  if (!program) {
    program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]] as const) {
      const part = gl.createShader(type) as WebGLShader;
      gl.shaderSource(part, text); gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) console.error(name, gl.getShaderInfoLog(part));
      gl.attachShader(program, part);
    }
    gl.linkProgram(program);
    programs.set(name, program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  if (screen.width !== w || screen.height !== h) { screen.width = w; screen.height = h; }
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, "u_res"), w, h);
  gl.uniform1f(gl.getUniformLocation(program, "u_t"), t);
  gl.uniform3fv(gl.getUniformLocation(program, "u_c"), colors.flatMap(rgb));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return true;
}

// Brightness as characters, as an ASCII field draws it.
export function letters(g: CanvasRenderingContext2D, w: number, h: number, cell: number, colors: [string, string], light: (x: number, y: number) => number) {
  g.font = `500 ${cell * 0.98}px ui-monospace,Menlo,Consolas,monospace`;
  g.textAlign = "center"; g.textBaseline = "middle";
  const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = Math.min(1, Math.max(0, light((c + 0.5) / cols, (r + 0.5) / rows)));
    const letter = RAMP[Math.floor(v * 9.99)];
    if (letter === " ") continue;
    g.fillStyle = v > 0.72 ? colors[1] : colors[0];
    g.globalAlpha = 0.2 + v * 0.8;
    g.fillText(letter as string, (c + 0.5) * cell, (r + 0.5) * cell);
  }
  g.globalAlpha = 1;
}

const scene: Record<string, (el: HTMLElement) => Draw> = {
  ascii(el) {
    const c = canvasIn(el), g = pen(c), colors: [string, string] = [css(el, "--accent"), css(el, "--glow")];
    return (t) => {
      const [w, h] = ready(c, g);
      letters(g, w, h, Math.max(7, w / 38), colors, (x, y) => {
        const wave = 0.5 + 0.3 * Math.sin(x * 11 - t * 1.1 + Math.sin(y * 4 + t * 0.6) * 1.8) + 0.2 * Math.sin(x * 5 + y * 9 - t * 0.8);
        return wave * Math.max(0, y - 0.18) * 1.25;
      });
    };
  },
  // Air bending around the route: each line keeps its height and lets short bright gusts run along it. A brand with route colors also gets the route itself.
  wind(el) {
    const c = canvasIn(el), g = pen(c), quiet = css(el, "--light"), loud = css(el, "--glow"), road = "calm" in el.dataset ? "" : css(el, "--route"), edge = css(el, "--edge");
    return (t) => {
      const [w, h] = ready(c, g), lines = 46;
      g.lineCap = "round";
      const y = (x: number, k: number) => {
        const u = x / w, bend = Math.exp(-((u - 0.62) ** 2) * 9);
        return h * (k * 1.3 - 0.15) + Math.sin(u * 3.4 + k * 5 + t * 0.35) * h * 0.035 + (k - 0.52) * bend * h * 0.34 - u * h * 0.1;
      };
      for (let i = 0; i < lines; i++) {
        const k = i / lines, seed = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
        const trace = (from: number, to: number) => { g.beginPath(); for (let x = from; x <= to; x += 6) g.lineTo(x, y(x, k)); g.stroke(); };
        g.strokeStyle = quiet; g.globalAlpha = 0.1; g.lineWidth = 1; trace(-6, w + 6);
        const long = w * (0.16 + seed * 0.3), x = ((t * (0.16 + seed * 0.2) + seed * 3) % 1) * (w + long * 2) - long;
        for (let s = 0; s < 6; s++) {
          g.strokeStyle = i % 9 === 4 ? loud : quiet;
          g.globalAlpha = (s + 1) / 6 * (i % 9 === 4 ? 0.95 : 0.5); g.lineWidth = i % 9 === 4 ? 2.2 : 1.2;
          trace(x + (s / 6) * long, x + ((s + 1) / 6) * long);
        }
      }
      g.globalAlpha = 1;
      if (!road) return;
      const thick = Math.max(3, Math.min(w, h) * 0.014), path = (from: number, to: number) => { g.beginPath(); for (let u = from; u <= to; u += 0.02) g.lineTo(u * w, h * (0.72 - u * 0.3 + Math.sin(u * 7) * 0.035 + Math.sin(u * 17 + 1) * 0.016)); g.stroke(); };
      g.lineJoin = "round";
      g.strokeStyle = edge; g.lineWidth = thick * 2; path(-0.04, 1.06);
      g.strokeStyle = road; g.lineWidth = thick; path(-0.04, 1.06);
      const at = (t * 0.07) % 1.4 - 0.3; g.strokeStyle = loud; path(at, at + 0.26);
    };
  },
};
for (const name of Object.keys(fields) as FieldName[]) {
  scene[name] = (el) => {
    const c = canvasIn(el), g = pen(c), colors = JSON.parse(within(el).dataset.colors as string) as string[];
    return (t) => {
      const w = Math.min(420, el.clientWidth), h = Math.round((w * el.clientHeight) / Math.max(1, el.clientWidth));
      if (!w || !h || !shade(name, fields[name], colors, w, h, t)) return;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.drawImage(screen, 0, 0);
    };
  };
}

export const own = (el: HTMLElement) => (scene[within(el).dataset.scene as string] ?? (() => () => {}))(el);
