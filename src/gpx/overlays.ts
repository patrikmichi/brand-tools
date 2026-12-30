// Profile, map and climb of a route on a transparent ground, as one picture or as the frames of an animation that draws them.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { writable } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import type { Look } from "../brand/repo.ts";
import { drawer, openPage } from "../render/browser.ts";
import type { Size } from "../schemas/formats.ts";
import { climbs, crosswinds, part, plan, profile, type Points, type Spot } from "./route.ts";

export interface Colors { road: string; edge: string; accent: string }
export interface OverlayOptions { out: string; size: Size; colors: Colors; frames?: number; wind?: number | undefined; profileHeight?: number | undefined }

export const colorsOf = (look?: Look): Colors => {
  const support = (look?.colors.support ?? {}) as Record<string, string>;
  return { road: support.route ?? "#FFFFFF", edge: support.route_edge ?? look?.colors.dark.background ?? "#1A1A1A", accent: look?.colors.dark.accent ?? look?.colors.accent ?? "#FFB000" };
};

const path = (points: Points) => `M${points.map((p) => p.join(" ")).join("L")}`;

// `drawn` marks what grows with the animation: a line along its path, everything with `wipe` from the left.
function shapes(spots: Spot[], size: Size, colors: Colors, { wind, profileHeight = 800 }: OverlayOptions): Record<"profile" | "map" | "climb", string> {
  const unit = Math.min(size.width, size.height) / 100;
  const line = (points: Points, color: string, width: number, cls = "drawn") => `<path class="${cls}" pathLength="1" d="${path(points)}" fill="none" stroke="${color}" stroke-width="${width * unit}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  const road = (points: Points) => line(points, colors.edge, 2) + line(points, colors.road, 1);
  const area = (points: Points, floor: number) => `<path class="wipe" d="${path(points)}V${floor}H${points[0]?.[0] ?? 0}Z" fill="${colors.accent}" fill-opacity="0.28"/>`;
  // Heights and places come in a box of 100, stretched to the picture; strokes keep their width.
  const svg = (inner: string, dots = "") => `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${inner}</svg>${dots}`;
  const dot = ([x, y]: [number, number], at: number) => `<i data-at="${at}" style="left:${x}%;top:${y}%;width:${2.4 * unit}px;height:${2.4 * unit}px;margin:${-1.2 * unit}px 0 0 ${-1.2 * unit}px;background:${colors.accent};box-shadow:0 0 0 ${0.4 * unit}px ${colors.edge}"></i>`;

  const climbed = climbs(spots), box = { left: 4, right: 96, top: 12, bottom: 90 };
  const high = profile(spots, box, profileHeight), tops = climbed.map((c) => part(spots, c.from, c.to));
  const whole = high.line(spots);
  const flat = plan(spots, size.width / size.height), course = flat.line(spots);
  const marked = wind === undefined ? climbed.map((c) => flat.line(part(spots, c.from, c.to))) : crosswinds(spots, wind).map(([a, b]) => flat.line(part(spots, a, b)));
  const hardest = [...climbed].sort((a, b) => b.gain * b.average - a.gain * a.average)[0];
  const hill = hardest ? part(spots, hardest.from, hardest.to) : spots;
  const steep = profile(hill, box, 60).line(hill);
  return {
    profile: svg(area(whole, box.bottom) + road(whole) + tops.map((t) => line(t.map(high.at), colors.accent, 1, "wipe")).join(""), tops.map((t) => dot(high.at(t.at(-1) as Spot), (high.at(t.at(-1) as Spot)[0] - box.left) / (box.right - box.left))).join("")),
    map: svg(road(course) + marked.map((m) => line(m, colors.accent, 1, "late")).join(""), dot(course[0] as [number, number], 0) + dot(course.at(-1) as [number, number], 1)),
    climb: svg(area(steep, box.bottom) + road(steep), dot(steep.at(-1) as [number, number], 1)),
  };
}

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}body{position:relative;width:100vw;height:100vh}svg{position:absolute;inset:0;width:100%;height:100%}i{position:absolute;border-radius:50%}</style>`;
// Shows the drawing at a share from 0 to 1 of the animation. Marked parts of a map come after its road.
const SHOW = `<script>window.show=(k)=>{
for(const e of document.querySelectorAll(".drawn,.late")){const at=e.classList.contains("late")?Math.max(0,(k-0.7)/0.3):document.querySelector(".late")?Math.min(1,k/0.7):k;e.style.strokeDasharray="1";e.style.strokeDashoffset=String(1-at);e.style.visibility=at>0?"visible":"hidden"}
for(const e of document.querySelectorAll(".wipe"))e.style.clipPath="inset(-20% "+(100-(4+92*k))+"% -20% 0)";
for(const e of document.querySelectorAll("i"))e.style.visibility=k>=Number(e.dataset.at)-0.001?"visible":"hidden";
}</script>`;
// The finished picture has no dashes, so it is shown as it is.
export async function overlays(spots: Spot[], options: OverlayOptions): Promise<string[]> {
  const { out, size, colors, frames = 0 } = options;
  if (!Number.isInteger(frames) || frames < 0 || frames > 600) throw new BrandError("frames is a whole number from 0 to 600");
  const drawings = shapes(spots, size, colors, options), work = mkdtempSync(join(tmpdir(), "brand-overlay-")), files: string[] = [];
  // Looked at before anything is written: a folder of frames that is a link would lead the pictures elsewhere.
  for (const name of Object.keys(drawings)) {
    writable(join(out, `${name}.png`));
    if (frames) writable(join(out, name));
  }
  mkdirSync(out, { recursive: true });
  const pictures = drawer();
  try {
    for (const [name, markup] of Object.entries(drawings)) {
      const source = join(work, `${name}.html`);
      writeFileSync(source, `${PAGE}<body>${markup}${SHOW}`);
      // Each frame of an animation adds to the time the drawing may take.
      files.push(...await pictures.draw(`the ${name} of the route`, async (browser) => {
        const page = await openPage(browser, size.width, size.height), shots: string[] = [];
        const shot = async (file: string) => {
          await page.screenshot({ path: writable(file) as `${string}.png`, omitBackground: true });
          shots.push(file);
        };
        await page.goto(pathToFileURL(source).href, { waitUntil: "load" });
        await shot(join(out, `${name}.png`));
        if (frames) mkdirSync(join(out, name), { recursive: true });
        for (let i = 1; i <= frames; i++) {
          await page.evaluate(`window.show(${i / frames})`);
          await shot(join(out, name, `${String(i).padStart(4, "0")}.png`));
        }
        await page.close();
        return shots;
      }, frames * 1_000));
    }
  } finally {
    await pictures.close();
    rmSync(work, { recursive: true, force: true });
  }
  return files;
}
