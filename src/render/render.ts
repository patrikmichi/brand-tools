// Writes posts as pictures, each in the exact size of its format.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { writable } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { loadFormats, loadLook } from "../brand/repo.ts";
import type { Size } from "../schemas/formats.ts";
import type { Post } from "../schemas/samples.ts";
import { launch, openPage } from "./browser.ts";
import { routeTemplates } from "../gpx/templates.ts";
import { bundle } from "./bundle.ts";
import { fonts } from "./fonts.ts";
import { ownTemplates, type Templates } from "./own.ts";
import { posts } from "./templates.ts";

export const BUILT_IN: { templates: Templates[]; css: URL[] } = { templates: [routeTemplates], css: [new URL("./post.css", import.meta.url), new URL("../gpx/route.css", import.meta.url)] };

export interface Picture extends Size { file: string; post: string; slide: number }
export interface RenderOptions { out: string; base?: string }

export const fileName = (name: string) => name.toLowerCase().replace(/[^\p{L}\d]+/gu, "-").replace(/^-+|-+$/g, "") || "post";

export const styles = () => BUILT_IN.css.map((url) => readFileSync(url, "utf8")).join("");

export async function renderPosts(root: string, list: Post[], { out, base = join(root, "visuals") }: RenderOptions): Promise<Picture[]> {
  const look = loadLook(root), formats = loadFormats(root), own = await ownTemplates(root);
  const extra = [...(own.templates ? [own.templates] : []), ...BUILT_IN.templates];
  const faces = new Map<string, string>(), names = await fonts(root, look, faces);
  // Templates name the families of the kit; a substitute takes their place under its own name.
  const shownLook = { ...look, type: { ...look.type } };
  for (const role of ["heading", "body", "accent"] as const) {
    const type = look.type[role];
    if (type?.family) Object.assign(shownLook.type, { [role]: { ...type, family: names.get(type.family) } });
  }
  const jobs = list.flatMap((post) => {
    const size = formats[post.format];
    if (!size) throw new BrandError(`${post.name}: ${post.format} is no format of visuals/formats.yaml: ${Object.keys(formats).join(", ")}`);
    return posts(shownLook, post, { root, base, size, extra }).map((html, i) => ({ html, size, post: post.name, slide: i + 1, file: join(out, `${fileName(post.name)}-${i + 1}.png`) }));
  });
  const twice = jobs.find((job, i) => jobs.findIndex((other) => other.file === job.file) !== i);
  if (twice) throw new BrandError(`two posts write ${twice.file}: give each post its own name`);

  const css = [...faces.values()].join("") + styles() + own.css, script = await bundle(new URL("./still.client", import.meta.url));
  mkdirSync(out, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "brand-render-")), browser = await launch();
  const cut: string[] = [], queue = jobs.map((job, i) => ({ ...job, page: join(work, `${i}.html`) }));
  const draw = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { width, height } = job.size;
      writeFileSync(job.page, `<!DOCTYPE html><meta charset="utf-8"><style>${css}body{margin:0;width:${width}px}</style><body data-slide="${job.slide - 1}">${job.html}<script type="module">${script}</script>`);
      const page = await openPage(browser, width, height);
      try {
        await page.goto(pathToFileURL(job.page).href, { waitUntil: "load" });
        await page.waitForFunction("window.drawn !== undefined", { timeout: 30_000 });
        const left = (await page.evaluate("window.drawn")) as string[];
        if (left.length) cut.push(`${job.post}, slide ${job.slide} (${width}×${height}): shorten "${left[0]}"`);
        else await page.screenshot({ path: writable(job.file) as `${string}.png` });
      } finally {
        await page.close();
      }
    }
  };
  try {
    await Promise.all([draw(), draw(), draw()]);
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  if (cut.length) throw new BrandError(`text does not fit:\n${cut.sort().join("\n")}`);
  return jobs.map(({ file, post, slide, size }) => ({ file, post, slide, width: size.width, height: size.height }));
}
