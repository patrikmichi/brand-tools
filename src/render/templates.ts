// Posts and stories as markup. A post is a list of slides; each slide names a template and brings its texts.
// Sizes in post.css are pixels of a picture whose shorter side is 1080, so the same markup fills a page, a preview or a screenshot.
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { contrast, mix } from "../check/color.ts";
import { inside } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import type { Look } from "../brand/repo.ts";
import type { Size } from "../schemas/formats.ts";
import type { Scene } from "../schemas/kit.ts";
import type { DraftSlide } from "../schemas/draft.ts";
import { commonProblems, focusSchema } from "../schemas/slides.ts";
import { fields } from "./fields.ts";
import type { Post } from "../schemas/samples.ts";
import { dash, drawnArrow, rule, strokeNames, strokes, type Stroke } from "./brush.ts";
import type { Templates, Tools } from "./own.ts";

// `~words~` are key words with a brushed line, for a brand that draws by hand; `~zigzag: words~` picks another one of brush.ts.
// `*words*` in a title are the key words: a marker line, the accent font or the accent color, as the kit says.
// `tone` is the ground of a slide: dark carries `photo` or the scene of the brand, pale and accent are plain.
// `focus` is the part of the photo that stays when it is cut, as in the CSS object-position: "30% 20%".
// `series` on a slide replaces the one of its post.
interface Picture { photo?: string; focus?: string }
export type Slide = Picture & { tone?: "dark" | "pale" | "accent"; series?: string } & (
  // For any brand.
  | { template: "hook"; chips?: string[]; title: string; text?: string }
  | { template: "point"; number?: string; title: string; text: string }
  | { template: "compare"; title?: string; before: { label: string; text: string }; after: { label: string; text: string } }
  | { template: "checklist"; title: string; items: string[] }
  | { template: "statement"; text: string; name?: string }
  | { template: "news"; chips?: string[]; title: string; text: string; source?: string }
  | { template: "offer"; chips?: string[]; title: string; facts: { name: string; value: string }[]; action: string }
  | { template: "question"; title: string; options: string[] }
  | { template: "cta"; title: string; text?: string; action: string }
  // For brands with pictures of their own.
  | { template: "card"; title: string; text?: string; action?: string }
  | { template: "overlap"; over: string; under: string }
  | { template: "pair"; title: string; text: string; photos: [Picture, Picture] }
  | { template: "spread"; over: string; small: string; under: string }
  | { template: "quote"; name: string; text: string }
  | { template: "stat"; value: string; text: string });
const esc = (value: unknown) => String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const drawnWords = new RegExp(`~(?:(${strokeNames.join("|")}): )?([^~]+)~`, "g");
const marked = (value: string) => esc(value).replace(/\*([^*]+)\*/g, "<mark>$1</mark>").replace(drawnWords, (_, kind: Stroke | undefined, words: string) => `<mark class="inked">${words}${strokes[kind ?? "sweep"]}</mark>`);
const title = (value: string) => `<h4>${marked(value)}</h4>`;
// The largest size, up to `most`, at which the longest word fits the width and all lines fit `height`. `wide` is a letter's width in parts of the size.
const big = (value: string, most: number, height: number, wide: number, room: number) => {
  const words = value.replace(drawnWords, "$2").replaceAll("*", "").split(/\s+/), longest = Math.max(...words.map((w) => w.length));
  let size = most;
  for (; size > 56; size -= 4) {
    let lines = 1, line = 0;
    for (const w of words) { if (line && (line + w.length) * wide * size > room) { lines++; line = 0; } line += w.length + 1; }
    if (longest * wide * size <= room && lines * size * 1.08 <= height) break;
  }
  return `<h4 class="big" style="--size:${size}">${marked(value)}</h4>`;
};
const chips = (list?: string[]) => (list?.length ? `<ul class="chips">${list.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : "");
// Drawn by the client of the preview page, and by still.ts for a picture.
const ground = '<div class="ground" data-field data-calm></div>';
// Says that the carousel goes on.
const arrow = `<svg class="next" viewBox="0 0 64 28" aria-hidden="true"><path d="M2 14H60M48 3L60 14L48 25"/></svg>`;

const act = (text?: string) => (text ? `<p class="action">${esc(text)}${arrow}</p>` : "");

function body(slide: Slide, photo: string, wide: number, tall: number, room: number, pick: (picture: Picture) => string): string | undefined {
  const fill = (value: string, most: number, height: number, width: number) => big(value, most, height, width, room);
  fields(slide);
  switch (slide.template) {
    case "hook": return `${chips(slide.chips)}<div class="main">${fill(slide.title, 148, 640 * tall, wide)}${slide.text ? `<p class="text">${esc(slide.text)}</p>` : ""}</div>`;
    case "point": return `${slide.number ? `<strong>${esc(slide.number)}</strong>` : ""}<div class="main${slide.number ? "" : " apart"}">${fill(slide.title, slide.number ? 104 : 140, 560, wide)}<p class="text">${esc(slide.text)}</p></div>`;
    case "compare": return [slide.before, slide.after].map((side, i) => `<div class="side ${i ? "after" : "before"}"><span>${esc(side.label)}</span>${fill(side.text, 92, 400 * tall, wide)}</div>`).join("");
    case "checklist": return `${fill(slide.title, 104, 340, wide)}<ul class="lines">${slide.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    case "statement": return `<div class="main">${fill(slide.text, 104, 700 * tall, wide)}${slide.name ? `<p class="text">${esc(slide.name)}</p>` : ""}</div>`;
    case "news": return `${chips(slide.chips)}<div class="main">${fill(slide.title, 112, 480 * tall, wide)}${slide.source ? `<p class="cited"><span>${esc(slide.source)}</span></p>` : ""}<p class="text">${esc(slide.text)}</p></div>`;
    case "offer": return `${chips(slide.chips)}${fill(slide.title, 120, 460, wide)}${act(slide.action)}<dl class="lines">${slide.facts.map((f) => `<div><dt>${esc(f.name)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl>`;
    case "question": return `<div class="main">${fill(slide.title, 124, 520 * tall, wide)}</div><ul class="options">${slide.options.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    case "cta": return `<div class="main">${fill(slide.title, 132, 620 * tall, wide)}${slide.text ? `<p class="text">${esc(slide.text)}</p>` : ""}${act(slide.action)}</div>`;
    case "card": return `<div class="over">${fill(slide.title, 136, 560, wide * 1.1)}${slide.text ? `${rule}<p class="text">${esc(slide.text)}</p>` : ""}${act(slide.action)}${slide.action ? strokes.sweep : ""}</div>`;
    case "overlap": return `<div class="inset">${photo}</div>${fill(slide.over, 210, 400, wide)}${fill(`*${slide.under}*`, 190, 400, wide)}`;
    case "pair": return `${fill(slide.title, 116, 260, wide)}<div class="two">${slide.photos.map((p) => `<div>${pick(p)}</div>`).join("")}</div><p class="text">${esc(slide.text)}</p>`;
    case "spread": return `${fill(slide.over, 270, 520, wide * 0.92)}<em>${esc(slide.small)}${strokes.ring}</em>${fill(slide.under, 270, 520, wide * 0.92)}`;
    case "quote": return `<div class="photo">${photo}</div><div class="said"><b>${esc(slide.name)}</b><q>${esc(slide.text)}</q></div>`;
    case "stat": return `<div class="photo">${photo}</div><strong>${esc(slide.value)}</strong><p class="text">${esc(slide.text)}</p>`;
  }
}

export interface Canvas { root: string; base: string; size: Size; extra: Templates[] }

// The width of a picture in the units of post.css: its shorter side is 1080.
export const units = ({ width, height }: Size) => Math.round(1080 * Math.max(1, width / height));

// Photos are looked for in `base`, then in design/; without a photo the scene of the brand stands in.
export function posts(brand: Look, post: Post, { root, base, size, extra }: Canvas): string[] {
  const design = join(root, "design"), scene = brand.scene;
  const c = brand.colors as Record<string, string | null> & { dark: Record<string, string | null> };
  const series = (brand.colors.series ?? {}) as Record<string, string>, more = (brand.colors.support ?? {}) as Record<string, string>;
  const dark = c.dark?.background ?? "#262626", light = c.dark?.text ?? "#FFFFFF";
  const bg = c.background ?? "#FFFFFF", ink = c.text ?? "#1A1A1A";
  const flat = c.muted ? mix(bg, c.muted.slice(0, 7), c.muted.length > 7 ? parseInt(c.muted.slice(7), 16) / 255 : 1) : mix(bg, ink, 0.7);
  const muted = contrast(flat, bg) >= 5 ? flat : mix(bg, ink, 0.72);
  const type = brand.type, marker = brand.captions.mark === "marker", slanted = marker || brand.captions.mark === "italic", serif = brand.captions.key === "accent" && type.accent?.family;
  const wide = /condensed/i.test(type.heading.family ?? "") ? 0.52 : type.heading.weights.some((w) => w > 800) ? 0.66 : 0.58;
  const logo = (file: string | null) => (file ? `<img class="logo" alt="${esc(brand.name)}" src="data:image/svg+xml;base64,${readFileSync(inside(root, file, design)).toString("base64")}">` : `<b class="logo">${esc(brand.logo.wordmark)}</b>`);
  // One folder after the other: a path that fits the first need not make sense counted from the second.
  const find = (file: string) => {
    for (const folder of [base, design]) {
      const full = inside(root, file, folder);
      if (existsSync(full)) return full;
    }
    throw new BrandError(`${post.name}: ${file} is not there, put it beside the posts or in design/`);
  };
  const photo = ({ photo: file, focus }: Picture) => {
    if (!file) return ground;
    // A picture of a pair brings its own position.
    if (focus !== undefined && !focusSchema.safeParse(focus).success) throw new BrandError(`${post.name}: focus is a position such as "30% 20%"`);
    const full = find(file), kind = extname(full).slice(1).toLowerCase();
    return `<img alt=""${focus ? ` style="object-position:${esc(focus)}"` : ""} src="data:image/${kind === "png" || kind === "webp" ? kind : "jpeg"};base64,${readFileSync(full).toString("base64")}">`;
  };
  const { ornament } = brand, wave = ornament?.kind === "waves" ? outline(inside(root, ornament.file, design)) : "";
  const edges = (slide: Slide, tone: "dark" | "pale" | "accent", accent: string) => {
    const full = ["hook", "cta", "statement", "news"].includes(slide.template), one = ["point", "checklist", "offer"].includes(slide.template);
    if (ornament?.kind === "drawn") return slide.template === "overlap" ? `<i class="dot"></i>${dash}` : "";
    if (ornament?.kind !== "waves" || !(full || one || slide.template === "question")) return "";
    const ground = tone === "accent" ? accent : tone === "dark" ? dark : bg;
    return ornament[tone === "dark" ? "on_dark" : tone === "accent" ? "on_accent" : "on_light"].map((color, i) => (one && i > 0) || (!full && i === 1) ? "" : `<svg class="wave ${one ? "corner" : `w${i + 1}`}" viewBox="0 0 250 54" aria-hidden="true" style="color:${esc(color === ground ? dark : color)}"><path d="${wave}"/></svg>`).join("");
  };
  const values = (name?: string) => {
    if (name && !series[name]) throw new BrandError(`${brand.slug} has no series ${name}: ${Object.keys(series).join(", ")}`);
    const accent = (name && series[name]) || c.accent || "#8A8A8A", glow = name ? accent : c.dark?.accent ?? light;
    // The kit says what stands on its accent; on the color of a series it is the one that reads better.
    const on = (!name && c.on_accent) || (contrast(dark, accent) >= contrast(light, accent) ? dark : light);
    // The accent as large type on the pale ground, or the next color of the kit that can be read there.
    const strong = [accent, c.primary, c.secondary].find((x) => x && contrast(x, bg) >= 3) ?? ink;
    const style = Object.entries({
      accent, on, dark, light, bg, ink, strong, label: contrast(glow, dark) >= 4.5 ? glow : light, glow, soft: `${scene.corner * 6}`,
      key: serif ? `"${serif}",serif` : "inherit", "key-w": serif ? 400 : "inherit", "key-style": serif || slanted ? "italic" : "inherit", muted, quiet: more.quiet ?? light, box: more.frame ?? "#CCCCCC",
      chip2: more.chip_blue ?? light, chip3: more.chip_green ?? light, route: more.route ?? light, edge: more.route_edge ?? dark, climb: more.climb ?? light, "climb-edge": more.climb_edge ?? accent,
      head: `"${type.heading.family}",system-ui,sans-serif`, body: `"${type.body.family}",system-ui,sans-serif`, w: Math.max(...type.heading.weights, 400), thin: Math.min(...type.body.weights, 500), track: `${(type.heading.tracking ?? 0) / 1000}em`, case: type.heading.case === "upper" ? "uppercase" : "none",
    }).map(([k, v]) => `--p-${k}:${v}`).concat(`--accent:${accent}`, `--glow:${glow}`, `--light:${light}`, `--dark:${dark}`).join(";");
    return { accent, on, style };
  };
  const story = size.height / size.width >= 1.6, shape = size.width > size.height ? "land" : size.width === size.height ? "square" : "";
  const tall = story ? 1.35 : size.width >= size.height ? 0.7 : 1;
  return post.slides.map((entry, i) => {
    const slide = entry as unknown as Slide;
    const tools: Tools = { esc, title, chips, find, story, look: brand };
    // In YAML a comma ends an unquoted text inside braces and the rest becomes an empty field.
    for (const [key, value] of Object.entries(slide)) if (value === null) throw new BrandError(`${post.name}, slide ${i + 1}: put the text before "${key}" in quotes, it has a comma`);
    const wrong = commonProblems(entry);
    if (wrong.length) throw new BrandError(`${post.name}, slide ${i + 1}: ${wrong.join(", ")}`);
    const { accent, on, style } = values(slide.series ?? post.series);
    const plain: Slide["template"][] = ["pair", "stat", "point", "checklist", "offer"], scenic: Slide["template"][] = ["card", "spread", "hook", "news", "question", "cta", "statement", "point"];
    const tone = slide.tone ?? ((plain.includes(slide.template) || extra.some((t) => t.pale?.includes(slide.template))) && !(slide.template === "point" && slide.photo) ? "pale" : "dark"), more = post.carousel && i < post.slides.length - 1;
    const onLight = tone === "pale" || (tone === "accent" && contrast(on, dark) < contrast(on, light));
    const scenery = tone === "dark" && scenic.includes(slide.template) && (slide.photo || !(ornament?.kind === "waves" && ornament.plain));
    // A brand's own template wins over a shared one of the same name.
    // The first template that takes the slide draws it; the ones after it are not run.
    const drawn = () => {
      try {
        for (const template of extra) {
          const made = template.draw(entry as DraftSlide, tools);
          if (made !== undefined) return made;
        }
        return body(slide, photo(slide), wide, tall * (wave ? 0.9 : 1), units(size) - 180, photo);
      } catch (error) {
        if (!(error instanceof BrandError)) throw error;
        throw new BrandError(`${post.name}, slide ${i + 1}: ${error.message}`);
      }
    };
    const markup = drawn();
    if (markup === undefined) throw new BrandError(`${post.name}, slide ${i + 1}: ${brand.slug} has no template ${slide.template}`);
    const scale = type.heading.posts ?? 1, sized = markup.replace(/--size:([\d.]+)/g, (_, size: string) => `--size:${Math.round(Number(size) * scale)}`);
    const signed = brand.logo.on_posts !== false && !(story && brand.logo.on_covers === false);
    const look = [marker ? "marker" : slanted ? "slanted" : "", serif ? "serif" : "", ornament?.kind === "drawn" ? "drawn" : "", wave ? "waved" : "", brand.logo.on_posts === false ? "bare" : "", scene.enter === "blur" ? "glass" : "", scene.field === "ascii" ? "high" : "", brand.logo.rules?.startsWith("centered") ? "centered" : ""].join(" ");
    return `<div class="frame ${story ? "story" : "post"} ${shape} ${look}" data-scene="${scene.field}" data-colors="${esc(JSON.stringify(sceneColors(brand, scene)))}" data-units="${units(size)}" style="${esc(`${style};aspect-ratio:${size.width}/${size.height};--p-units:${units(size)}`)}"><div class="slide ${slide.template} ${tone}">${scenery ? `<div class="photo">${photo(slide)}</div><div class="shade"></div>` : ""}${edges(slide, tone, accent)}${sized}${signed ? logo(onLight ? brand.logo.on_light : brand.logo.on_dark) : ""}${more ? (ornament?.kind === "drawn" ? drawnArrow : arrow) : ""}</div></div>`;
  });
}

// The outline of a one-colored drawing.
export function outline(file: string): string {
  const d = readFileSync(file, "utf8").match(/<path[^>]*\sd="([^"<>]+)"/)?.[1];
  if (!d) throw new BrandError(`${file} has no path`);
  return d;
}

export const sceneColors = (look: Look, scene: Scene): string[] => {
  const c = look.colors as Record<string, string | null> & { dark: Record<string, string | null> }, accent = c.accent ?? "#8A8A8A", dark = c.dark?.background ?? "#262626";
  return scene.colors ?? [dark, c.dark?.accent ?? "#D0D0D0", accent, accent, mix(accent, dark, 0.45)];
};
