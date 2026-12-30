// Reads a GPX track and gives what the cycling templates draw: the profile, the map, climbs and roads with wind from the side.
import { readFileSync, statSync } from "node:fs";
import { BrandError } from "../brand/problem.ts";

export type Points = [number, number][];
// `km` counts from the start, `ele` is in meters, `x` and `y` are meters east and north of the first point.
export interface Spot { km: number; ele: number; x: number; y: number }
export interface Climb { from: number; to: number; gain: number; average: number; steepest: number; category: string }

const step = 0.05; // km between two points after resampling
const gap = 200; // m that two parts of a track may be apart and still be one road
const around = <T>(list: T[], i: number, by: number, value: (item: T) => number) => {
  const part = list.slice(Math.max(0, i - by), i + by + 1);
  return part.reduce((sum, item) => sum + value(item), 0) / part.length;
};

export function track(gpx: string): Spot[] {
  const raw: Spot[] = [];
  let first: [number, number] | undefined;
  // A part begins with the first of its points that can be read.
  let starts = true;
  const found = gpx.split(/<\/?(?:trkseg|rte)\b[^>]*>/).flatMap((segment) => [...segment.matchAll(/<(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g)].map((match, index) => ({ match, first: index === 0 })));
  for (const { match: [, , head = "", inner = ""], first: opens } of found) {
    starts ||= opens;
    const lat = Number(head.match(/\blat\s*=\s*["']([^"']+)/)?.[1]), lon = Number(head.match(/\blon\s*=\s*["']([^"']+)/)?.[1]);
    const height = inner.match(/<ele>\s*([^<\s]+)/)?.[1], last = raw.at(-1);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    first ??= [lat, lon];
    const x = (lon - first[1]) * 111_320 * Math.cos((first[0] * Math.PI) / 180), y = (lat - first[0]) * 110_574;
    const apart = starts && last ? Math.hypot(x - last.x, y - last.y) : 0;
    if (apart > gap) throw new BrandError(`the GPX has a gap of ${(apart / 1000).toFixed(1)} km between two parts: export one continuous track`);
    starts = false;
    const ele = height === undefined ? Number.NaN : Number(height), km = last ? last.km + Math.hypot(x - last.x, y - last.y) / 1000 : 0;
    if (!last || km > last.km) raw.push({ km, ele, x, y });
  }
  if (raw.length < 2) throw new BrandError("the GPX has no track");
  if (raw.some((p) => !Number.isFinite(p.ele))) throw new BrandError("the GPX has points without a height: export it again with elevation");
  // Points at even distances, so that slopes and averages count every meter the same.
  const total = (raw.at(-1) as Spot).km, even: Spot[] = [];
  for (let i = 0, n = 0; i <= Math.floor(total / step); i++) {
    const km = i * step;
    while (n < raw.length - 2 && (raw[n + 1] as Spot).km < km) n++;
    const a = raw[n] as Spot, b = raw[n + 1] as Spot, k = Math.min(1, (km - a.km) / (b.km - a.km));
    even.push({ km, ele: a.ele + (b.ele - a.ele) * k, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  }
  even.push(raw.at(-1) as Spot);
  // Receivers jump by a few meters; a mean over 300 m takes that out and keeps every climb.
  return even.map((p, i) => ({ ...p, ele: around(even, i, 3, (q) => q.ele) }));
}

const files = new Map<string, Spot[]>();
export const route = (file: string) => {
  const key = `${file} ${statSync(file).mtimeMs}`, known = files.get(key) ?? track(readFileSync(file, "utf8"));
  files.set(key, known);
  return known;
};

export const length = (spots: Spot[]) => (spots.at(-1) as Spot).km;
export const near = (spots: Spot[], km: number) => spots.reduce((best, p) => (Math.abs(p.km - km) < Math.abs(best.km - km) ? p : best));
export const part = (spots: Spot[], from: number, to: number) => spots.filter((p) => p.km >= from - 1e-6 && p.km <= to + 1e-6);
export const ascent = (spots: Spot[]) => {
  // Counts a rise once it is more than noise.
  let sum = 0, low = (spots[0] as Spot).ele, high = low;
  for (const { ele } of spots) {
    if (ele > high) high = ele;
    else if (high - ele > 5) { if (high - low > 5) sum += high - low; low = high = ele; }
    if (ele < low) low = high = ele;
  }
  return sum + (high - low > 5 ? high - low : 0);
};

const steepest = (spots: Spot[], over = 0.3) => {
  const n = Math.round(over / step);
  return Math.max(0, ...spots.slice(n).map((p, i) => { const a = spots[i] as Spot; return (p.ele - a.ele) / ((p.km - a.km) * 10); }));
};

// A climb goes on through short flats and ends where the road loses 30 m or stays level for 2 km.
export function climbs(spots: Spot[]): Climb[] {
  const found: Climb[] = [];
  for (let i = 0; i < spots.length - 1;) {
    let top = i;
    const start = spots[i] as Spot;
    for (let n = i + 1; n < spots.length; n++) {
      const p = spots[n] as Spot, best = spots[top] as Spot;
      if (p.ele < start.ele) break;
      if (p.ele > best.ele) top = n;
      else if (best.ele - p.ele > 30 || p.km - best.km > 2) break;
    }
    // The flat run-in does not belong to the climb: it starts where the average to the top is highest for its length.
    const end = spots[top] as Spot;
    let foot = i, score = 0;
    for (let n = i; n < top; n++) {
      const p = spots[n] as Spot, gain = end.ele - p.ele, value = gain * (gain / ((end.km - p.km) * 10));
      if (value > score) { score = value; foot = n; }
    }
    const a = spots[foot] as Spot, gain = end.ele - a.ele, long = end.km - a.km, average = long ? gain / (long * 10) : 0;
    if (gain >= 40 && long >= 0.5 && average >= 3) {
      // Length in meters times gradient, the common rule of thumb. The race decides the official one.
      const size = long * 1000 * average;
      const category = size >= 80_000 ? "HC" : size >= 64_000 ? "1" : size >= 32_000 ? "2" : size >= 16_000 ? "3" : "4";
      found.push({ from: a.km, to: end.km, gain, average, steepest: steepest(spots.slice(foot, top + 1)), category });
    }
    i = Math.max(top, i + 1);
  }
  return found;
}

// Parts of at least 2 km where the wind, given in degrees it comes from, hits the riders from the side.
export function crosswinds(spots: Spot[], from: number): [number, number][] {
  const near500 = Math.round(0.5 / step), side = spots.map((_, i) => {
    const a = spots[Math.max(0, i - near500)] as Spot, b = spots[Math.min(spots.length - 1, i + near500)] as Spot;
    const heading = Math.atan2(b.x - a.x, b.y - a.y) * (180 / Math.PI);
    return Math.abs(Math.sin(((from - heading) * Math.PI) / 180)) > Math.sin((50 * Math.PI) / 180);
  });
  const found: [number, number][] = [];
  side.forEach((hit, i) => {
    const { km } = spots[i] as Spot, last = found.at(-1);
    if (!hit) return;
    if (last && km - last[1] <= 0.6) last[1] = km;
    else found.push([km, km]);
  });
  return found.filter(([a, b]) => b - a >= 2);
}

// Keeps the points that shape the line (Douglas and Peucker).
function simple(points: Points, slack: number): Points {
  const [a, b] = [points[0], points.at(-1)] as [[number, number], [number, number]], size = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0, at = 0;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  points.forEach(([x, y], i) => {
    // To the nearest point of the piece from a to b, so that a road past one of its ends and back is kept.
    const t = size ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (size * size))) : 0;
    const off = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
    if (off > far) { far = off; at = i; }
  });
  return far > slack ? [...simple(points.slice(0, at + 1), slack).slice(0, -1), ...simple(points.slice(at), slack)] : [a, b];
}
const round = (points: Points): Points => points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);

// A box of 100 by 100 that is `shape` times as wide as high on the picture, north up.
export function plan(spots: Spot[], shape: number) {
  const xs = spots.map((p) => p.x), ys = spots.map((p) => p.y);
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((80 * shape) / Math.max(1, right - left), 74 / Math.max(1, high - low));
  const at = (p: Spot): [number, number] => [50 + ((p.x - (left + right) / 2) * scale) / shape, 47 - (p.y - (low + high) / 2) * scale];
  return { at, line: (part: Spot[]) => round(simple(part.map(at), 0.25)) };
}

// Heights in a box of 100 by 100. A flat stage stays flat: the box is at least `least` meters high.
export function profile(spots: Spot[], box: { left: number; right: number; top: number; bottom: number }, least: number) {
  const first = (spots[0] as Spot).km, long = length(spots) - first, eles = spots.map((p) => p.ele), low = Math.min(...eles), span = Math.max(least, Math.max(...eles) - low);
  const at = (p: Spot): [number, number] => [box.left + ((p.km - first) / long) * (box.right - box.left), box.bottom - ((p.ele - low) / span) * (box.bottom - box.top)];
  return { at, line: (part: Spot[]) => round(simple(part.map(at), 0.2)) };
}
