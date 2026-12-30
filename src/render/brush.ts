// Lines as if made with a dry brush. A line is a bundle of bristles that run side by side along one path,
// so it can be drawn from its start to its end with stroke-dashoffset, also where it turns back.
type Point = [number, number];
interface Line { points: Point[]; width: number }

const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// A smooth curve through all points.
function curve(points: Point[]): Point[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))] as Point, out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = Math.max(3, Math.min(14, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 8)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, along = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([along(0), along(1)]);
    }
  }
  return [...out, at(points.length - 1)];
}

const BRISTLES = 9;
export function bristles({ points, width }: Line, seed = 7): string {
  const next = random(seed), path = curve(points), last = path.length - 1;
  return Array.from({ length: BRISTLES }, (_, b) => {
    const side = (b / (BRISTLES - 1)) * 2 - 1, edge = Math.abs(side), phase = next() * 6;
    // The outer bristles touch later and lift sooner, so both ends are ragged and the tail runs dry.
    const from = Math.floor(last * next() * 0.03 * (1 + edge)), to = Math.ceil(last * (1 - next() * (0.05 + edge * 0.16)));
    const line = path.slice(from, Math.max(from + 2, to + 1)).map(([x, y], i) => {
      const n = i + from, [x0, y0] = path[Math.max(0, n - 1)] as Point, [x1, y1] = path[Math.min(last, n + 1)] as Point, length = Math.hypot(x1 - x0, y1 - y0) || 1, t = n / last;
      const press = (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 1.25))) * (1 + 0.12 * Math.sin(t * 9 + phase)), off = side * (width / 2) * press;
      return `${(x - ((y1 - y0) / length) * off).toFixed(1)} ${(y + ((x1 - x0) / length) * off).toFixed(1)}`;
    });
    return `<path pathLength="1" stroke-width="${((width / BRISTLES) * (1.75 - edge * 0.75 + next() * 0.3)).toFixed(2)}" d="M${line.join("L")}"/>`;
  }).join("");
}

export const brush = (cls: string, box: string, ...lines: Line[]) =>
  `<svg class="pen ${cls}" viewBox="${box}" preserveAspectRatio="none" aria-hidden="true">${lines.map((line, i) => `<g>${bristles(line, 7 + i * 31)}</g>`).join("")}</svg>`;

// What can stand at a key word. All but the ring and the rays lie under it.
export const strokes = {
  sweep: brush("sweep", "0 0 430 44", { points: [[8, 20], [120, 12], [270, 10], [422, 17]], width: 7.5 }),
  double: brush("double", "0 0 430 44", { points: [[8, 13], [140, 8], [290, 7], [422, 11]], width: 5.2 }, { points: [[62, 31], [170, 26], [280, 25], [376, 28]], width: 4.1 }),
  zigzag: brush("zigzag", "0 0 430 44", { points: [[8, 9], [210, 5], [412, 8], [400, 12], [220, 17], [48, 24], [62, 27], [210, 24], [372, 25], [356, 29], [240, 33], [130, 39]], width: 3.5 }),
  wave: brush("wavy", "0 0 430 44", { points: [[8, 24], [50, 13], [96, 25], [146, 12], [196, 25], [248, 12], [298, 25], [350, 13], [422, 20]], width: 5.2 }),
  loop: brush("loop", "0 0 430 44", { points: [[8, 17], [130, 13], [236, 16], [276, 27], [258, 38], [232, 31], [244, 18], [310, 11], [422, 12]], width: 4.1 }),
  ring: brush("ring", "0 0 300 130", { points: [[214, 13], [130, 5], [42, 21], [9, 62], [44, 106], [150, 123], [252, 106], [291, 62], [256, 22], [170, 7], [104, 14]], width: 3.5 }),
  rays: brush("rays", "0 0 60 60", { points: [[8, 30], [6, 18], [7, 6]], width: 2.9 }, { points: [[20, 36], [32, 24], [42, 12]], width: 2.9 }, { points: [[26, 48], [40, 45], [55, 40]], width: 2.9 }),
};
export type Stroke = keyof typeof strokes;
export const strokeNames = Object.keys(strokes) as Stroke[];

export const rule = brush("rule", "0 0 420 24", { points: [[6, 13], [120, 9], [250, 13], [414, 10]], width: 4.1 });
export const dash = brush("line", "0 0 140 24", { points: [[4, 13], [50, 9], [92, 14], [138, 10]], width: 4.1 });
export const drawnArrow = brush("next", "0 0 104 56", { points: [[4, 31], [28, 24], [54, 32], [96, 26]], width: 3.5 }, { points: [[70, 7], [84, 17], [98, 26], [84, 36], [74, 49]], width: 3.5 });
