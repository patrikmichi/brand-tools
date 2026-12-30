// Finds brand repositories and reads their files through the schemas.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { hex } from "../check/color.ts";
import { brandSchema, type BrandFile } from "../schemas/brand.ts";
import { formatsSchema, STANDARD_FORMATS, type Size } from "../schemas/formats.ts";
import { kitSchema, type Kit } from "../schemas/kit.ts";
import { calendarSchema, publishingSchema, topicsSchema, type CalendarEvent, type Publishing } from "../schemas/strategy.ts";
import { writingSchema, type Writing } from "../schemas/writing.ts";
import { BrandError } from "./problem.ts";
import { inside } from "./paths.ts";
import { loadNote, loadText, loadYaml } from "./yaml.ts";

export const FILES = {
  brand: "brand.yaml",
  kit: "design/kit.yaml",
  design: "design/design.md",
  strategy: "strategy/strategy.md",
  publishing: "strategy/publishing.yaml",
  accounts: "strategy/accounts.yaml",
  topics: "strategy/topics.yaml",
  calendar: "strategy/calendar.yaml",
  writing: "writing/writing.md",
  examples: "writing/examples.md",
  formats: "visuals/formats.yaml",
  samples: "visuals/samples.yaml",
  takes: "visuals/templates/templates.yaml",
  reels: "visuals/video/samples.yaml",
  news: "systems/news.yaml",
  gpx: "systems/gpx.yaml",
} as const;

export const isBrand = (folder: string) => existsSync(join(folder, FILES.brand));

// The brand that `from` lies in.
export function findBrand(from: string): string {
  for (let folder = resolve(from); ; folder = dirname(folder)) {
    if (isBrand(folder)) return folder;
    if (dirname(folder) === folder) throw new BrandError(`no brand.yaml in ${resolve(from)} or above it: go into a brand repository or name one`);
  }
}

// Every brand repository directly under `root`, by slug.
export function listBrands(root: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const folder = join(root, entry.name);
    if (!entry.isDirectory() || !isBrand(folder)) continue;
    const { slug } = loadBrand(folder).data;
    if (found.has(slug)) throw new BrandError(`two brands are called ${slug}: ${found.get(slug)} and ${folder}`);
    found.set(slug, folder);
  }
  return found;
}

export const loadBrand = (root: string) => loadYaml(root, FILES.brand, brandSchema);
export const loadKit = (root: string) => loadYaml(root, FILES.kit, kitSchema);
export const loadPublishing = (root: string) => loadYaml(root, FILES.publishing, publishingSchema);
export const loadWriting = (root: string) => loadNote(root, FILES.writing, writingSchema);

export const loadTopics = (root: string): string[] =>
  existsSync(inside(root, FILES.topics)) ? loadYaml(root, FILES.topics, topicsSchema).data.topics.map((t) => t.name) : [];

export const loadCalendar = (root: string): CalendarEvent[] =>
  existsSync(inside(root, FILES.calendar)) ? loadYaml(root, FILES.calendar, calendarSchema).data.events : [];

export function loadFormats(root: string): Record<string, Size> {
  if (!existsSync(inside(root, FILES.formats))) return STANDARD_FORMATS;
  return loadYaml(root, FILES.formats, formatsSchema).data.formats;
}

// Pillars are the third level headings of the strategy.
export const loadStrategy = (root: string) => {
  const text = loadText(root, FILES.strategy);
  return { text, pillars: [...text.matchAll(/^### (.+)$/gm)].map((m) => (m[1] as string).trim()) };
};

// What writing and planning need to know about a brand.
export interface Content { root: string; brand: BrandFile; writing: Writing; guide: string; strategy: string; pillars: string[]; publishing: Publishing; topics: string[] }

export function loadContent(root: string): Content {
  const writing = loadWriting(root), { text, pillars } = loadStrategy(root);
  return { root, brand: loadBrand(root).data, writing: writing.data, guide: writing.body.trim(), strategy: text, pillars, publishing: loadPublishing(root).data, topics: loadTopics(root) };
}

// The kit with the name of its brand, as templates and the preview page take it.
export type Look = Kit & { name: string; slug: string; languages: string[] };
// Colors come out as codes, which is what styles are cut from and contrast is measured on.
const coded = <T>(value: T): T =>
  (typeof value === "string" ? hex(value) : Array.isArray(value) ? value.map(coded) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, coded(v)])) : value) as T;

export function loadLook(root: string): Look {
  const { name, slug, languages } = loadBrand(root).data, kit = loadKit(root).data, { captions, ornament, scene } = kit;
  return {
    ...kit, name, slug, languages,
    colors: coded(kit.colors),
    captions: { ...captions, color: coded(captions.color), highlight: coded(captions.highlight), background: coded(captions.background) },
    ornament: ornament?.kind === "waves" ? { ...ornament, on_dark: coded(ornament.on_dark), on_accent: coded(ornament.on_accent), on_light: coded(ornament.on_light) } : ornament,
    scene: { ...scene, ...(scene.colors ? { colors: coded(scene.colors) } : {}), ...(scene.light ? { light: coded(scene.light) } : {}) },
  };
}
