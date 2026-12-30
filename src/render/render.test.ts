import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { PNG } from "pngjs";
import { FILES, loadFormats } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { buildPreview } from "../preview/build.ts";
import { postsSchema } from "../schemas/samples.ts";
import { sampleBrand, temporary } from "../testing/fixture.ts";
import { chromeCandidates, launch } from "./browser.ts";
import { renderPosts } from "./render.ts";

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
