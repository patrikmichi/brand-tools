// Slides about a route or a race: previews with a profile, ratings, times, maps and climbs, drawn from points or from a GPX file.
// Their colors are those of the kit.
import { fields } from "../render/fields.ts";
import type { Templates, Tools } from "../render/own.ts";
import type { DraftSlide } from "../schemas/draft.ts";
import { climbs, crosswinds, length, near, part, plan, profile, route, type Points } from "./route.ts";

type FlagKind = "start" | "sprint" | "climb" | "finish";
type Slide =
  | { template: "cover"; chips: string[]; title: string; profile?: { points: Points; flags: { x: number; kind: FlagKind; label?: string }[]; from: string; to: string } | { gpx: string; flags?: { km: number; kind: "sprint" | "climb"; label?: string }[]; from: string; to: string } }
  | { template: "ratings"; title: string; rows: { stars: number; names: string }[] }
  | { template: "times"; title: string; rows: { time: string; names: string }[] }
  // Points lie in a square of 100, y down; `hot` is the first and last point of the part that matters.
  | { template: "map"; title: string; text: string; points: Points; hot: [number, number]; from: string; to: string }
  | { template: "climb"; title: string; name: string; facts: string[]; points: Points; hot: [number, number] }
  // The same drawn from a GPX file; all places are kilometers from the start. `wind` is where it comes from, in degrees.
  | { template: "map"; title: string; text: string; gpx: string; wind?: number; hot?: [number, number][]; from: string; to: string }
  | { template: "climb"; title: string; name: string; facts?: string[]; gpx: string; km?: [number, number] };

const path = (points: Points) => `M${points.map((p) => p.join(" ")).join("L")}`;
const svg = (cls: string, inner: string) => `<svg class="${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;
const road = (points: Points, hot: Points[]) =>
  `<path class="edge" d="${path(points)}"/><path class="road" d="${path(points)}"/>${hot.map((line) => `<path class="hot" d="${path(line)}"/>`).join("")}`;
const between = (points: Points, [a, b]: [number, number]) => [points.slice(a, b + 1)];

// Lines of air, the same on every run. They bend where the race splits, and some carry a bright gust.
const air = ( Array.from({ length: 34 }, (_, i) => {
  const k = i / 33, seed = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
  const line: Points = Array.from({ length: 41 }, (_, n) => {
    const u = n / 40;
    return [u * 100, +(k * 128 - 14 + Math.sin(u * 3.4 + k * 5) * 3.5 + (k - 0.52) * Math.exp(-((u - 0.62) ** 2) * 9) * 34 - u * 10).toFixed(2)];
  });
  const from = Math.floor(seed * 28);
  return `<path d="${path(line)}"/><path class="gust${i % 9 === 4 ? " loud" : ""}" d="${path(line.slice(from, from + 6 + Math.floor(seed * 8)))}"/>`;
}).join(""));
// The lines run from left to right until a wind turns them.
const wind = (from = 270) => svg("wind", air).replace("<svg ", `<svg style="rotate:${from - 270}deg;scale:${from === 270 ? 1 : 1.8}" `);

const flag = (esc: Tools["esc"], kind: string, label = "") => {
  const shapes: Record<string, string> = {
    start: `<path d="M4 4L40 22L4 40Z" class="go"/>`,
    sprint: `<path d="M2 13L42 4V31L2 40Z" class="sprint"/><text x="22" y="27">${esc(label || "S")}</text>`,
    climb: `<path d="M2 13L42 4V31L2 40Z" class="cat"/><text x="22" y="27">${esc(label)}</text>`,
    finish: `<path d="M0 7H44V37H0Z" class="white"/><path d="M0 7h11v10H0zM22 7h11v10H22zM11 17h11v10H11zM33 17h11v10H33zM0 27h11v10H0zM22 27h11v10H22z"/>`,
  };
  return `<svg viewBox="0 0 44 44" aria-hidden="true">${shapes[kind] ?? ""}</svg>`;
};

// Sharp and slanted like the key words; the ones a rider did not get stay as a shadow.
const star = `<svg viewBox="0 0 60 48" aria-hidden="true"><path d="M35.5 2.0L37.5 17.2L53.6 17.9L38.4 28.0L39.1 43.6L27.7 34.6L12.0 43.6L20.2 28.0L9.8 17.9L26.2 17.2Z"/></svg>`;

type Of<T extends Slide["template"]> = Extract<Slide, { template: T }>;
function stage(p: Extract<NonNullable<Of<"cover">["profile"]>, { gpx: string }>, find: (file: string) => string) {
  const spots = route(find(p.gpx)), { at, line } = profile(spots, { left: 6, right: 95, top: 32, bottom: 78 }, 800);
  const x = (km: number) => at(near(spots, km))[0];
  const own = p.flags ?? climbs(spots).map((c) => ({ km: c.to, kind: "climb" as const, label: c.category }));
  const flags: { x: number; kind: FlagKind; label?: string }[] = [{ x: x(0), kind: "start" }, ...own.map((f) => ({ x: x(f.km), kind: f.kind, label: f.label })), { x: x(length(spots)), kind: "finish" }];
  return { points: line(spots), flags, from: p.from, to: p.to };
}
// The box of the map is 1.5 times as wide as high in a post and about square in a story.
function overview(slide: Extract<Of<"map">, { gpx: string }>, find: (file: string) => string, story: boolean) {
  const spots = route(find(slide.gpx)), { line } = plan(spots, story ? 0.94 : 1.5);
  const hot = slide.hot ?? (slide.wind === undefined ? [] : crosswinds(spots, slide.wind));
  return { points: line(spots), hot: hot.map(([a, b]) => line(part(spots, a, b))) };
}
// Without `km` it takes the hardest climb; the colored part is its steepest 300 m.
function hill(slide: Extract<Of<"climb">, { gpx: string }>, find: (file: string) => string) {
  const all = route(find(slide.gpx)), hardest = climbs(all).sort((a, b) => b.gain * b.average - a.gain * a.average)[0];
  const [a, b] = slide.km ?? (hardest ? [hardest.from, hardest.to] : [0, length(all)]), spots = part(all, a, b);
  if (spots.length < 8) throw new Error(`${slide.gpx}: km ${a} to ${b} is too short for a climb`);
  const { line } = profile(spots, { left: 10, right: 92, top: 4, bottom: 96 }, 60);
  const [foot, top] = [spots[0], spots.at(-1)] as [(typeof spots)[number], (typeof spots)[number]];
  let at = 0, most = -Infinity;
  spots.slice(6).forEach((p, i) => { const q = spots[i] as typeof p, grade = (p.ele - q.ele) / ((p.km - q.km) * 10); if (grade > most) { most = grade; at = i; } });
  const facts = slide.facts ?? [`${(top.km - foot.km).toFixed(1)}km`, `${((top.ele - foot.ele) / ((top.km - foot.km) * 10)).toFixed(1)}% avg`, `300m at ${most.toFixed(1)}%`];
  return { points: line(spots), hot: [line(spots.slice(at, at + 7))], facts };
}

function draw(entry: DraftSlide, tools: Tools): string | undefined {
  const slide = entry as unknown as Slide, { esc, title, chips, find, story, look } = tools;
  // Lines of air cross the map where the scene of the brand is wind, or where the wind is known.
  const windy = (from?: number) => (look.scene.field === "wind" || from !== undefined ? wind(from) : "");
  if (["cover", "ratings", "times", "map", "climb"].includes(slide.template)) fields(slide);
  switch (slide.template) {
    case "cover": {
      const p = slide.profile && "gpx" in slide.profile ? stage(slide.profile, find) : slide.profile;
      return `${chips(slide.chips)}${title(slide.title)}` + (p
        ? `<div class="box profile">${svg("", `<path class="hot" d="${path(p.points)}"/>`)}${p.flags.map((f) => `<i class="${f.kind}" style="left:${f.x}%">${flag(esc, f.kind, f.label)}</i>`).join("")}</div><p class="ends"><b>${esc(p.from)}</b><b>${esc(p.to)}</b></p>` : "");
    }
    case "ratings": return `${title(slide.title)}<ul class="rows">${slide.rows.map((r) => `<li><span class="stars" role="img" aria-label="${r.stars} of 5 stars">${star.repeat(r.stars)}${star.replace("<svg", '<svg class="off"').repeat(Math.max(0, 5 - r.stars))}</span>${esc(r.names)}</li>`).join("")}</ul>`;
    case "times": return `${title(slide.title)}<ul class="rows">${slide.rows.map((r) => `<li><b>${esc(r.time)}</b><span>${esc(r.names)}</span></li>`).join("")}</ul>`;
    case "map": {
      const end = ([x, y]: [number, number], name: string) => `<i style="left:${x}%;top:${y}%"><b>${esc(name)}</b></i>`;
      const { points, hot } = "gpx" in slide ? overview(slide, find, story) : { points: slide.points, hot: between(slide.points, slide.hot) };
      return `${title(slide.title)}<p class="text">${esc(slide.text)}</p><div class="box">${windy("gpx" in slide ? slide.wind : undefined)}${svg("road", road(points, hot))}${end(points[0] as [number, number], slide.from)}${end(points.at(-1) as [number, number], slide.to)}</div>`;
    }
    case "climb": {
      const { points, hot, facts } = "gpx" in slide ? hill(slide, find) : { points: slide.points, hot: between(slide.points, slide.hot), facts: slide.facts };
      const first = points[0] as [number, number];
      return `${title(slide.title)}<div class="hill">${svg("", `<defs><linearGradient id="hill" x1="0" y1="0" x2="0" y2="1"><stop class="top"/><stop class="low" offset="1"/></linearGradient></defs><path class="fill" d="${path(points)}V100H${first[0]}Z"/>${road(points, hot)}`)}</div><div class="foot"><b>${esc(slide.name)}</b><p class="text">${facts.map(esc).join(" · ")}</p></div>`;
    }
  }
}

export const routeTemplates: Templates = { pale: ["cover"], draw };
