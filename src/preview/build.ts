// Draws brands as one self-contained page: the reel layouts, captions, sample posts, type and colors.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { contrast, mix } from "../check/color.ts";
import { undecided } from "../check/kit.ts";
import { inside, writable } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { FILES, loadFormats, loadLook, type Look as Brand } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import type { TypeSpec } from "../schemas/kit.ts";
import { postsSchema, reelsSchema, type ReelSamples } from "../schemas/samples.ts";
import { strokeNames, strokes } from "../render/brush.ts";
import { bundle } from "../render/bundle.ts";
import { fonts } from "../render/fonts.ts";
import { ownTemplates } from "../render/own.ts";
import { BUILT_IN, styles } from "../render/render.ts";
import { outline, posts, sceneColors } from "../render/templates.ts";
import { captions, esc, field, reels, sign, text, type Look } from "./reels.ts";

const colorNames: Record<string, string> = { on_accent: "text on accent" };

function swatches(colors: Brand["colors"], ground: string): string {
  const flat: [string, string][] = [];
  for (const [name, value] of Object.entries(colors)) {
    if (typeof value === "string") flat.push([colorNames[name] ?? name, value]);
    else if (Array.isArray(value)) value.forEach((v, i) => flat.push([`${name} ${i + 1}`, v]));
    else if (value) for (const [k, v] of Object.entries(value)) if (v) flat.push([name === "series" ? k : `${name === "dark" ? "dark " : ""}${k.replaceAll("_", " ")}`, v]);
  }
  return flat.map(([name, hex]) => {
    const solid = hex.slice(0, 7);
    const ink = contrast(solid, "#FFFFFF") >= contrast(solid, "#111111") ? "#FFFFFF" : "#111111";
    const veil = hex.length > 7;
    return `<li style="background:${esc(veil ? ground : hex)};color:${veil ? (contrast(ground, "#FFFFFF") > 4 ? "#FFFFFF" : "#111111") : ink}">${veil ? `<i style="background:${esc(hex)}"></i>` : ""}<b>${esc(name)}</b><code>${esc(hex)}</code></li>`;
  }).join("");
}

async function brandView(root: string, faces: Map<string, string>): Promise<{ nav: string; html: string; css: string }> {
  const brand = loadLook(root), dir = join(root, "design"), file = (name: string) => inside(root, name, dir);
  const c = brand.colors as Record<string, string | null> & { dark: Record<string, string | null> };
  const scene = brand.scene, support = (brand.colors.support ?? {}) as Record<string, string>, chip = support.chip ?? support.chip_blue;
  const bg = c.background ?? "#FFFFFF", ink = c.text ?? "#1A1A1A", accent = c.accent ?? "#8A8A8A", on = c.on_accent ?? "#FFFFFF";
  const dark = c.dark.background ?? "#262626", light = c.dark.text ?? "#FFFFFF", glow = c.dark.accent ?? "#D0D0D0", mark = brand.captions.highlight ?? glow;
  const loaded = await fonts(root, brand, faces);
  const use = (t: TypeSpec | null) => (t?.family ? `"${loaded.get(t.family)}",` : "");
  const heading = use(brand.type.heading), body = use(brand.type.body), script = use(brand.type.accent);
  const strongest = (t: TypeSpec, other: number) => Math.max(...(t.weights.length ? t.weights : [other]));
  const kind = brand.signature?.[0]?.preview;
  const image = (name: string | null) =>
    name ? `<img alt="${esc(brand.name)}" src="data:image/svg+xml;base64,${readFileSync(file(name)).toString("base64")}">` : `<span class="wordmark">${esc(brand.logo.wordmark)}</span>`;
  const swaps = Object.entries(brand.fonts).filter(([, f]) => f.substitute).map(([name, f]) => `${name} is shown in ${f.substitute}`);
  const missing: string[] = [];
  missing.push(...undecided({ ...brand, claim: undefined }).map((p) => p.replaceAll("_", " ").replaceAll(".", ": ")));
  const vars = [
    `--bg:${bg}`, `--ink:${ink}`, `--accent:${accent}`, `--on:${on}`, `--dark:${dark}`, `--light:${light}`, `--glow:${glow}`, `--mark:${mark}`, `--box:${brand.captions.background ?? dark}`, `--say:${brand.captions.color ?? "#FFFFFF"}`,
    `--head:${heading}system-ui,sans-serif`, `--body:${body}system-ui,sans-serif`, `--script:${script || heading}system-ui,sans-serif`, `--tag:${brand.captions.key === "accent" ? `400 7.4cqw/1.1 ${script}` : `${strongest(brand.type.body, 500)} 5cqw/1.2 ${body}`}system-ui,sans-serif`,
    `--key:${brand.captions.key === "accent" ? script : heading}system-ui,sans-serif`, `--kw:${brand.captions.key === "accent" ? 400 : strongest(brand.type.heading, 600)}`,
    `--w:${strongest(brand.type.heading, 600)}`, `--b:${strongest(brand.type.body, 500)}`, `--track:${(brand.type.heading.tracking ?? 0) / 1000}em`,
    `--case:${brand.type.heading.case === "upper" ? "uppercase" : "none"}`, `--grain:${scene.grain}`, `--corner:${scene.corner * 4}px`, `--soft:${scene.corner / 2}cqw`,
    ...(support.route ? [`--route:${support.route}`, `--edge:${support.route_edge}`] : []), ...(chip ? [`--chip:${chip}`] : []),
  ].join(";");
  const waves = brand.ornament?.kind === "waves" ? brand.ornament : null;
  const data = [
    `data-name="${esc(brand.name)}"`, `data-scene="${scene.field}"`, `data-enter="${scene.enter}"`, scene.align ? `data-align="${scene.align}"` : "", brand.captions.mark === "marker" ? "data-marker" : "", chip ? "data-chips" : "", brand.ornament?.kind === "drawn" ? "data-drawn" : "",
    `data-colors="${esc(JSON.stringify(sceneColors(brand, scene)))}"`,
    `data-light="${esc(JSON.stringify(scene.light ?? [dark, glow, "#FFF1E2", mix(dark, "#FFFFFF", 0.1), "#D6B8A4"]))}"`,
    waves ? `data-wave="${outline(file(waves.file))}" data-waves="${esc(JSON.stringify(waves.on_dark))}"` : "",
    brand.mark ? `data-mark="${readFileSync(file(brand.mark)).toString("base64")}"` : "",
  ].join(" ");
  const own = await ownTemplates(root), extra = [...(own.templates ? [own.templates] : []), ...BUILT_IN.templates], formats = loadFormats(root);
  const s: ReelSamples | undefined = existsSync(inside(root, FILES.reels)) ? loadYaml(root, FILES.reels, reelsSchema).data : undefined;
  const runs = (waves?.on_dark ?? []).map((color, i) => `<svg class="layer run r${i + 1}" data-from="${0.1 + i * 0.16}" data-to="7.1" viewBox="0 0 250 54" aria-hidden="true" style="color:${esc(color)}"><path d="${outline(file(waves?.file ?? ""))}"/></svg>`);
  const look: Look = { wires: brand.ornament?.kind === "drawn" ? "drawn" : scene.wires ?? "curve", waves: runs };
  const picture = (name: string) => {
    const kind = extname(name).slice(1).toLowerCase();
    return `<img alt="" src="data:image/${kind === "jpg" ? "jpeg" : kind};base64,${readFileSync(inside(root, name, file(brand.imagery?.folder ?? ""))).toString("base64")}">`;
  };
  const shown = brand.imagery ? readdirSync(file(brand.imagery.folder)).filter((f) => /\.(webp|png|jpe?g)$/i.test(f)).sort().slice(0, 10) : [];
  const pictures = brand.imagery ? `<section class="wrap"><h2>Pictures</h2><p class="lead">${esc(brand.imagery.style)}. Rule: ${esc(brand.imagery.rules)}.</p><div class="pictures">${shown.map(picture).join("")}</div>${brand.imagery.prompt ? `<p class="lead"><b>Prompt:</b> ${esc(brand.imagery.prompt)}</p>` : ""}</section>` : "";
  const samples = existsSync(inside(root, FILES.samples)) ? loadYaml(root, FILES.samples, postsSchema).data : [];
  const shownLook = { ...brand, type: { ...brand.type } };
  for (const role of ["heading", "body", "accent"] as const) {
    const type = brand.type[role];
    if (type?.family) Object.assign(shownLook.type, { [role]: { ...type, family: loaded.get(type.family) } });
  }
  const social = !samples.length ? "" : `<section class="wrap"><h2>Social</h2><p class="lead">${brand.content ? `${esc(brand.content.formats.join(", "))} about ${esc(brand.content.about.join(", "))}. A post asks to ${esc(brand.content.action)}. ` : ""}Texts are samples.</p>${samples.map((post) => {
    const size = formats[post.format];
    return size ? `<h3>${esc(post.name)}</h3><div class="posts ${esc(post.format)}">${posts(shownLook, post, { root, base: dirname(join(root, FILES.samples)), size, extra }).join("")}</div>` : "";
  }).join("")}</section>
`;
  const specimens = !s ? "" : `<div class="specimens">
<div class="specimen">${field}<div class="poster"><div>${text(s.split.headline[0] ?? "", 0.86, 40)}</div><mark>${text(s.split.headline[1] ?? "", 0.86, 40)}</mark></div><p>${esc(s.split.say)}</p></div>
<div class="specimen paper"><p class="glyphs">Aa Ľľ Čč Šš Ťť Žž Ôô 0123456789 €&nbsp;%</p><p class="names"><span>${esc(brand.type.heading.family)} ${brand.type.heading.weights.join(", ")}</span><span>${esc(brand.type.body.family)} ${brand.type.body.weights.join(", ")}</span></p></div>
<div class="specimen solid"><p>${esc(s.sum.targetTag)}<br>${esc(s.sum.perTag)}</p><div>${text(s.sum.result, 0.86, 60)}<p>${esc(s.sum.unit)}</p></div></div></div>`;
  const html = `<article id="brand-${esc(brand.slug)}" style="${esc(vars)}" ${data}>
<header>${sign(kind)}<div class="wrap"><h1>${image(brand.logo.on_dark)}</h1>${brand.claim ? `<p>${esc(brand.claim)}</p>` : ""}</div></header>
${s ? `<section class="wrap"><h2>Reels</h2><p class="lead">The six recipes in this brand's scene, colors and type. Texts and numbers are samples, the figure stands where the footage of the speaker goes.</p><div class="reels">${reels(s, look)}</div></section>
<section class="wrap"><h2>Captions</h2><p class="lead">Four ways to set speech. The full subtitle file always exists beside them.</p><div class="reels captions">${captions(s, look)}</div></section>` : ""}
${social}${look.wires === "drawn" ? `<section class="wrap"><h2>Brushed lines</h2><p class="lead">One on a slide at most, and not on every slide.</p><ul class="strokes">${strokeNames.map((name) => `<li><span class="inked">${esc(s?.split.word ?? "Word")}${strokes[name]}</span><small>${name}</small></li>`).join("")}</ul></section>` : ""}<section class="wrap"><h2>Type</h2>${specimens}${swaps.length ? `<p class="lead">${esc(swaps.join(". "))}, because the font may not be passed on.</p>` : ""}</section>
${pictures}${brand.signature ? `<section class="band"><div class="wrap"><h2>Signature</h2><div class="signs">${brand.signature.map((x) => `<div><div class="stage">${sign(x.preview)}</div><h3>${esc(x.element)}</h3><p>${esc(x.build)}.</p><p><b>Where:</b> ${esc(x.use)}.</p></div>`).join("")}</div></div></section>` : ""}
<section class="wrap"><h2>Colors</h2><ul class="swatches">${swatches(brand.colors, bg)}</ul><p class="lead">Text on background ${contrast(ink, bg).toFixed(1)} to 1, text on accent ${contrast(on, accent).toFixed(1)} to 1, caption highlight on dark ${contrast(mark, dark).toFixed(1)} to 1. Reading needs 4.5, large type 3.</p></section>
<section class="logos"><div class="on-light">${image(brand.logo.on_light)}</div><div class="on-dark">${image(brand.logo.on_dark)}</div></section>
<section class="wrap facts"><div><h2>Never</h2><ul>${[...new Set([...brand.avoid, ...brand.motion.avoid])].map((x) => `<li>${esc(x)}</li>`).join("") || "<li>nothing written down yet</li>"}</ul></div><div><h2>Undecided</h2><ul>${missing.map((x) => `<li>${esc(x)}</li>`).join("") || "<li>nothing</li>"}</ul></div><div><h2>Source</h2><p>${esc(brand.source)}</p>${brand.languages.length ? `<p>Languages: ${esc(brand.languages.join(", "))}</p>` : ""}${brand.type.install ? `<p>${esc(brand.type.install)}</p>` : ""}</div></section>
</article>`;
  return { nav: `<a href="#${esc(brand.slug)}">${esc(brand.name)}</a>`, html, css: own.css };
}

export async function buildPreview(roots: string[], out: string): Promise<string> {
  if (!roots.length) throw new BrandError("there is no brand to show: point --root at the folder that holds the brand repositories, each with its brand.yaml");
  const faces = new Map<string, string>(), views: Awaited<ReturnType<typeof brandView>>[] = [];
  for (const root of roots) views.push(await brandView(root, faces));
  const js = await bundle(new URL("./client", import.meta.url));
  const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Brand preview</title>
<meta name="viewport" content="width=device-width">
<link rel="icon" href="data:,">
<style>${[...faces.values()].join("")}${readFileSync(new URL("./page.css", import.meta.url), "utf8")}${styles()}${views.map((v) => v.css).join("")}</style></head><body>
<nav>${views.map((v) => v.nav).join("")}<button type="button" id="safe" aria-pressed="false">Safe zones</button><button type="button" id="pause" aria-pressed="false">Pause</button></nav>
${views.map((v) => v.html).join("\n")}
<script type="module">${js}</script></body></html>
`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(writable(out), page);
  return `${out}: ${roots.map((r) => basename(r)).join(", ")}, ${Math.round(page.length / 1024)} KB`;
}
