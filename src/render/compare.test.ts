// Holds the renderer against an earlier one: BRAND_KITS names a folder that keeps all kits in brands/<slug>/ and
// draws them with `bun social/render.ts <slug> <posts.yaml> <folder>`. Skipped when the variable is not set.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { test } from "node:test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { parse, stringify } from "yaml";
import { FILES } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { postsSchema } from "../schemas/samples.ts";
import { temporary } from "../testing/fixture.ts";
import { findChrome } from "./browser.ts";
import { renderPosts } from "./render.ts";

// The share of pixels that may differ, and how far a pixel may be off before it counts.
const SHARE = 0.002, THRESHOLD = 0.1;

const source = process.env.BRAND_KITS ? resolve(process.env.BRAND_KITS) : undefined;
const read = (file: string) => parse(readFileSync(file, "utf8")) as Record<string, unknown>;

interface OldPreview { fonts: Record<string, { files?: Record<string, string> }>; scene: object; mark?: string; reels: object }

// One kit of the old layout as a brand repository.
function convert(kits: string, slug: string): string {
  const from = join(kits, "brands", slug), root = join(temporary(slug), slug), design = join(root, "design");
  for (const folder of [design, join(design, "fonts"), join(root, "visuals", "video"), join(root, "visuals", "templates")]) mkdirSync(folder, { recursive: true });
  const { name, slug: _, kind, languages, ...kit } = read(join(from, "brand.yaml"));
  const preview = read(join(from, "preview.yaml")) as unknown as OldPreview;
  for (const font of Object.values(preview.fonts)) for (const [weight, file] of Object.entries(font.files ?? {})) {
    cpSync(join(from, file), join(design, "fonts", basename(file)));
    (font.files as Record<string, string>)[weight] = `fonts/${basename(file)}`;
  }
  for (const folder of ["logos", "graphics", "images", "fonts"]) if (existsSync(join(from, folder))) cpSync(join(from, folder), join(design, folder), { recursive: true });
  writeFileSync(join(root, FILES.brand), stringify({ format: 1, name, slug, kind, languages: (languages as string[]).length ? languages : ["en"], timezone: "UTC", channels: [], systems: [] }));
  writeFileSync(join(root, FILES.kit), stringify({ ...kit, fonts: preview.fonts, scene: preview.scene, ...(preview.mark ? { mark: preview.mark } : {}) }));
  writeFileSync(join(root, FILES.reels), stringify(preview.reels));
  cpSync(join(from, "samples.yaml"), join(root, FILES.samples));
  for (const file of readdirSync(from)) {
    if (file.endsWith(".gpx")) cpSync(join(from, file), join(root, "visuals", file));
    if (file.endsWith(".css")) cpSync(join(from, file), join(root, "visuals", "templates", file));
  }
  return root;
}

test("the sample posts look as the earlier renderer drew them", { skip: source ? false : "BRAND_KITS is not set", timeout: 900_000 }, async (t) => {
  // A copy, because the earlier renderer writes a cache beside itself.
  const kits = temporary("kits");
  cpSync(source as string, kits, { recursive: true, filter: (path) => !/[\\/](\.git|node_modules|out)$/.test(path) });
  const chrome = findChrome();
  const slugs = readdirSync(join(kits, "brands")).filter((s) => !s.startsWith("_") && existsSync(join(kits, "brands", s, "samples.yaml"))).sort();
  for (const slug of slugs) await t.test(slug, async (sub) => {
    const before = temporary("before"), after = temporary("after");
    const old = spawnSync("bun", ["social/render.ts", slug, `brands/${slug}/samples.yaml`, before], { cwd: kits, encoding: "utf8", env: { ...process.env, CHROME: chrome } });
    assert.equal(old.status, 0, old.stderr || String(old.error));
    const root = convert(kits, slug);
    await renderPosts(root, loadYaml(root, FILES.samples, postsSchema).data, { out: after });
    const names = readdirSync(before).filter((f) => f.endsWith(".png")).sort();
    assert.deepEqual(readdirSync(after).sort(), names);
    const off: string[] = [];
    let worst = 0;
    for (const name of names) {
      const a = PNG.sync.read(readFileSync(join(before, name))), b = PNG.sync.read(readFileSync(join(after, name)));
      assert.deepEqual([b.width, b.height], [a.width, a.height], name);
      const map = new PNG({ width: a.width, height: a.height });
      const share = pixelmatch(a.data, b.data, map.data, a.width, a.height, { threshold: THRESHOLD }) / (a.width * a.height);
      worst = Math.max(worst, share);
      if (share > SHARE) {
        off.push(`${name}: ${(share * 100).toFixed(2)}%`);
        writeFileSync(join(after, name.replace(".png", ".diff.png")), PNG.sync.write(map));
      }
    }
    sub.diagnostic(`${slug}: ${names.length} pictures, ${off.length} over ${SHARE * 100}%, worst ${(worst * 100).toFixed(3)}%; old ${before}, new ${after}`);
    assert.deepEqual(off, []);
  });
});
