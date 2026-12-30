import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { PNG } from "pngjs";
import type { Browser } from "puppeteer-core";
import { FILES, loadFormats, loadLook } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { buildPreview } from "../preview/build.ts";
import { postsSchema } from "../schemas/samples.ts";
import { contrast, hex } from "../check/color.ts";
import { checkBrand } from "../check/index.ts";
import { fieldProblems } from "../schemas/slides.ts";
import { change, sampleBrand, temporary } from "../testing/fixture.ts";
import { chromeCandidates, drawer, launch, openPage } from "./browser.ts";
import { fonts } from "./fonts.ts";
import { renderPosts } from "./render.ts";
import { posts } from "./templates.ts";

const size = (file: string) => {
  const { width, height } = PNG.sync.read(readFileSync(file));
  return `${width}×${height}`;
};

test("every format gives a picture of exactly its size", async () => {
  const root = sampleBrand(), formats = loadFormats(root);
  const list = loadYaml(root, FILES.samples, postsSchema).data;
  const every = Object.keys(formats).flatMap((format) => list.map((post) => ({ ...post, format, name: `${format} ${post.name}` })));
  const pictures = await renderPosts(root, every, { out: temporary("out") });
  assert.equal(pictures.length, every.reduce((n, p) => n + p.slides.length, 0));
  for (const picture of pictures) {
    const wanted = formats[every.find((e) => e.name === picture.post)?.format ?? ""];
    assert.equal(size(picture.file), `${wanted?.width}×${wanted?.height}`);
  }
});

// A page that is not in front gets no animation frames, so a picture that waits for one may never be done.
test("a picture does not wait for an animation frame", { timeout: 60_000 }, async () => {
  const root = sampleBrand();
  writeFileSync(join(root, "visuals", "templates", "templates.ts"), 'export const draw = () => "<script>window.requestAnimationFrame = () => 0</script><h1>Still</h1>";\n');
  const post = { name: "Still", format: "post", slides: [{ template: "mine", title: "Still" }] };
  assert.equal((await renderPosts(root, [post], { out: temporary("out") })).length, 1);
});

const never = async (browser: Browser) => (await openPage(browser, 10, 10)).evaluate("new Promise(() => {})");

test("a page that never answers is drawn again in a new Chrome", { timeout: 60_000 }, async () => {
  const pictures = drawer(1000), used: Browser[] = [];
  try {
    const answer = await pictures.draw("Frozen, slide 1", async (browser) => {
      used.push(browser);
      return used.length === 1 ? never(browser) : (await openPage(browser, 10, 10)).evaluate("1 + 1");
    });
    assert.equal(answer, 2);
    assert.equal(used.length, 2);
    assert.notEqual(used[0], used[1]);
    assert.equal(used[0]?.connected, false);
  } finally {
    await pictures.close();
  }
});

test("a picture that never answers is given up after the second try, in one sentence", { timeout: 60_000 }, async () => {
  const pictures = drawer(1000);
  let tries = 0;
  try {
    await assert.rejects(pictures.draw("Frozen, slide 1", (browser) => (tries++, never(browser))), { name: "BrandError", message: "Frozen, slide 1: Chrome stopped answering, also after starting it again; close other programs and try once more" });
    assert.equal(tries, 2);
  } finally {
    await pictures.close();
  }
});

test("text that cannot fit is refused", async () => {
  const items = Array.from({ length: 40 }, () => "A long line that goes on");
  const post = { name: "Too long", format: "newsletter", slides: [{ template: "checklist", title: "All of it", items }] };
  await assert.rejects(renderPosts(sampleBrand(), [post], { out: temporary("out") }), /text does not fit[\s\S]*Too long, slide 1/);
});

test("a brand's own template is used, and a photo outside the brand is refused", async () => {
  const root = sampleBrand(), one = (template: string, more: object = {}) => [{ name: template, format: "post", slides: [{ template, title: "Own *template*", ...more }] }];
  writeFileSync(join(root, "visuals", "templates", "templates.ts"), 'export const draw = (slide: { template: string; title: string }, tools: { title: (v: string) => string }) => (slide.template === "mine" ? tools.title(slide.title) : undefined);\n');
  assert.equal((await renderPosts(root, one("mine"), { out: temporary("out") })).length, 1);
  await assert.rejects(renderPosts(root, one("hook", { photo: "../../other.png" }), { out: temporary("out") }), /leads outside/);
  await assert.rejects(renderPosts(root, one("nothing"), { out: temporary("out") }), /no template nothing/);
});

test("the preview page opens without errors in the console", async () => {
  const out = join(temporary("preview"), "page.html");
  await buildPreview([sampleBrand()], out);
  const browser = await launch();
  try {
    const page = await browser.newPage(), errors: string[] = [];
    page.on("console", (message) => void (message.type() === "error" && errors.push(message.text())));
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(pathToFileURL(out).href, { waitUntil: "load" });
    await new Promise((done) => setTimeout(done, 1500));
    assert.deepEqual(errors, []);
    assert.ok((await page.$$(".frame")).length > 10);
    assert.equal((await page.$$(".reel")).length, 10);
  } finally {
    await browser.close();
  }
});

test("Chrome is looked for where each system puts it", () => {
  assert.ok(chromeCandidates("darwin", {}).some((p) => p.includes("Google Chrome.app")));
  assert.ok(chromeCandidates("win32", { PROGRAMFILES: "C:/Program Files" }).some((p) => p.endsWith("chrome.exe")));
  assert.ok(chromeCandidates("linux", { PATH: "/opt/bin" }).some((p) => p.includes("opt")));
});

const injected = '"><img src=x onerror=alert(1)>';
const post = (slide: object) => [{ name: "One", format: "post", slides: [slide] }];
const draw = (root: string, slide: object) => renderPosts(root, post(slide) as never, { out: temporary("out") });

test("values of YAML cannot become markup", async () => {
  const slide = { template: "hook", title: "Hi" };
  await assert.rejects(draw(sampleBrand(), { ...slide, tone: injected }), /tone/);
  await assert.rejects(draw(sampleBrand(), { template: "ratings", title: "Hi", rows: [{ stars: injected, names: "A" }] }), /stars/);
  await assert.rejects(draw(sampleBrand(), { template: "map", title: "Hi", text: "x", from: "a", to: "b", points: [[injected, 1], [2, 2]], hot: [0, 1] }), /points/);
  await assert.rejects(draw(sampleBrand(), { ...slide, photo: "x.png", focus: "1%;background:url(http://a.example)" }), /focus/);
  for (const [find, replace] of [['accent: "#1F6F5C"', `accent: '${injected}'`], ["family: Inter, weights: [700]", "family: '</style><script>', weights: [700]"]] as const) {
    const root = sampleBrand();
    change(root, "design/kit.yaml", find, replace);
    assert.throws(() => loadLook(root), /kit\.yaml|accent|family/);
  }
});

test("a name of a color is shown as text on the preview page", async () => {
  const root = sampleBrand(), out = join(temporary("preview"), "page.html");
  change(root, "design/kit.yaml", 'support: { chip: "#FFFFFF" }', `support: { chip: "#FFFFFF", '<img src=y>': "#000000" }`);
  await buildPreview([root], out);
  assert.ok(!readFileSync(out, "utf8").includes("<img src=y>"));
});

test("an own template that takes a slide is the only one that runs", async () => {
  const root = sampleBrand();
  writeFileSync(join(root, "visuals", "templates", "templates.ts"), 'export const draw = (slide: { template: string }) => (slide.template === "ratings" ? "<h4>Own</h4>" : undefined);\n');
  assert.equal((await draw(root, { template: "ratings", best: ["A"] })).length, 1);
  assert.deepEqual(checkBrand(root).problems, []);
});

test("a slide without the fields of its template is named by check and render", async () => {
  const root = sampleBrand();
  writeFileSync(join(root, "visuals", "samples.yaml"), "- name: List\n  format: post\n  slides:\n    - { template: checklist, title: All }\n");
  assert.match(checkBrand(root).problems.map((p) => p.message).join(), /items/);
  await assert.rejects(draw(root, { template: "checklist", title: "All" }), /items/);
});

test("a path from the drafts into design is found", () => {
  const root = sampleBrand();
  writeFileSync(join(root, "design", "art.png"), "x");
  const [html] = posts(loadLook(root), post({ template: "hook", title: "Hi", photo: "../../design/art.png" })[0] as never, { root, base: join(root, "vault", "03-drafts"), size: { width: 1080, height: 1350 }, extra: [] });
  assert.match(html ?? "", /data:image\/png/);
});

test("the accent carries the text color of the kit, a series one that can be read", () => {
  const root = sampleBrand();
  change(root, "design/kit.yaml", 'on_accent: "#FFFFFF"', 'on_accent: "#F0FFF0"');
  const style = (series?: string) => posts(loadLook(root), { ...post({ template: "hook", title: "Hi", tone: "accent" })[0], ...(series ? { series } : {}) } as never, { root, base: root, size: { width: 1080, height: 1350 }, extra: [] })[0] ?? "";
  assert.match(style(), /--p-on:#F0FFF0/);
  assert.match(style("amber"), /--p-on:#14201D/);
});

test("two brands with other files for one family keep their own on one page", async () => {
  const first = sampleBrand(), second = sampleBrand(), faces = new Map<string, string>();
  cpSync(join(second, "design", "fonts", "inter-700.woff2"), join(second, "design", "fonts", "inter-400.woff2"));
  const a = await fonts(first, loadLook(first), faces), b = await fonts(second, loadLook(second), faces);
  assert.equal(a.get("Inter"), "Inter");
  assert.notEqual(b.get("Inter"), "Inter");
  assert.equal(faces.size, 2);
  assert.equal((await fonts(first, loadLook(first), faces)).get("Inter"), "Inter");
});

test("preview output is not written through a link, and needs a brand", async () => {
  const folder = temporary("preview"), target = join(temporary("target"), "kept.txt"), out = join(folder, "page.html");
  writeFileSync(target, "kept");
  symlinkSync(target, out, "file");
  await assert.rejects(buildPreview([sampleBrand()], out), /is a link/);
  assert.equal(readFileSync(target, "utf8"), "kept");
  await assert.rejects(buildPreview([], join(folder, "empty.html")), /brand/);
});

test("brand render does not read samples that lead outside", () => {
  const root = sampleBrand(), outside = join(temporary("outside"), "samples.yaml");
  writeFileSync(outside, "secret: [unclosed");
  rmSync(join(root, "visuals", "samples.yaml"));
  symlinkSync(outside, join(root, "visuals", "samples.yaml"), "file");
  const run = spawnSync(process.execPath, [join(import.meta.dirname, "..", "cli", "main.ts"), "render", "--brand", root], { encoding: "utf8" });
  assert.match(run.stderr, /leads outside/);
  assert.ok(!run.stderr.includes("unclosed"));
});

test("colors written as names, rgb() or hsl() are the same colors as their codes", () => {
  for (const [written, code] of [["black", "#000000"], ["rgb(0, 0, 0)", "#000000"], ["hsl(0, 0%, 0%)", "#000000"], ["RebeccaPurple", "#663399"], ["rgb(255 0 0 / 50%)", "#FF000080"], ["hsl(120, 100%, 25%)", "#008000"], ["#fff", "#ffffff"]] as const) assert.equal(hex(written), code, written);
  assert.equal(contrast("black", "white"), 21);
  const logo = (on: string) => {
    const root = sampleBrand();
    change(root, "design/kit.yaml", 'accent: "#1F6F5C"', 'accent: "#F2E2A0"');
    change(root, "design/kit.yaml", 'on_accent: "#FFFFFF"', `on_accent: ${on}`);
    const [html = ""] = posts(loadLook(root), post({ template: "hook", title: "Hi", tone: "accent" })[0] as never, { root, base: root, size: { width: 1080, height: 1350 }, extra: [] });
    return html.match(/<img class="logo"[^>]*>/)?.[0];
  };
  for (const on of ["black", '"rgb(0, 0, 0)"']) assert.equal(logo(on), logo('"#000000"'), on);
});

test("a font style keeps a range written in lower case", async () => {
  const cache = temporary("cache"), address = "https://fonts.example/a.css", file = "https://fonts.example/a.woff2";
  const keep = (url: string, body: string) => writeFileSync(join(cache, "fonts", createHash("sha256").update(url).digest("hex").slice(0, 24)), body);
  mkdirSync(join(cache, "fonts"));
  keep(address, `@font-face{font-family:'A';font-weight:400;src:url(${file});unicode-range: u+0100-024f}`);
  keep(file, "x");
  const before = process.env.BRAND_CACHE, root = sampleBrand(), look = loadLook(root), faces = new Map<string, string>();
  process.env.BRAND_CACHE = cache;
  try {
    await fonts(root, { ...look, type: { ...look.type, body: look.type.heading }, fonts: { Inter: { css: address } } }, faces);
  } finally {
    if (before === undefined) delete process.env.BRAND_CACHE;
    else process.env.BRAND_CACHE = before;
  }
  assert.match(faces.get("Inter") ?? "", /unicode-range: u\+0100-024f;/);
});

test("the own templates say which slides they take; without that the check leaves shared fields open", () => {
  const root = sampleBrand(), folder = join(root, "visuals", "templates");
  writeFileSync(join(root, "visuals", "samples.yaml"), "- name: Own\n  format: post\n  slides:\n    - { template: ratings, best: [A] }\n    - { template: checklist, title: All }\n");
  writeFileSync(join(folder, "templates.ts"), 'export const pale = ["checklist"];\nexport const draw = (slide: { template: string }) => ({ ratings: "<h4>Own</h4>" })[slide.template];\n');
  const unknown = checkBrand(root);
  assert.deepEqual(unknown.problems, []);
  assert.ok(unknown.open.some((o) => o.includes("templates.yaml")));
  writeFileSync(join(folder, "templates.yaml"), "takes: [ratings]\n");
  const known = checkBrand(root);
  assert.match(known.problems.map((p) => p.message).join(), /^items:/);
  assert.ok(!known.open.some((o) => o.includes("templates.yaml")));
});

test("check and render agree on the focus of a picture in a pair", () => {
  const slide = { template: "pair", title: "Two", text: "x", photos: [{ photo: "a.png", focus: "30%, 20%" }, {}] };
  assert.match(fieldProblems(slide).join(), /focus/);
});
