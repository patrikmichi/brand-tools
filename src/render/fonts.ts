// Makes the fonts of a kit usable in a page, as embedded files.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { inside } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import type { FontSource, TypeSpec } from "../schemas/kit.ts";
import type { Look } from "../brand/repo.ts";

// Downloaded fonts are kept here: BRAND_CACHE, else the cache folder of the system.
const cache = () => process.env.BRAND_CACHE ?? join(
  process.platform === "win32" ? process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local")
    : process.platform === "darwin" ? join(homedir(), "Library", "Caches")
      : process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"),
  "brand-tools",
);

// Font services now and then answer 502, so a failed request is tried three times and an answer is kept.
async function download(url: string, usable: (body: string) => boolean = () => true): Promise<Buffer> {
  const kept = join(cache(), "fonts", createHash("sha256").update(url).digest("hex").slice(0, 24));
  if (existsSync(kept)) return readFileSync(kept);
  for (let attempt = 1; ; attempt++) {
    let why: string;
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36" }, signal: AbortSignal.timeout(30_000) });
      const body = Buffer.from(await res.arrayBuffer());
      if (res.ok && usable(body.toString("utf8"))) {
        try {
          mkdirSync(join(cache(), "fonts"), { recursive: true });
          writeFileSync(kept, body);
        } catch {
          // Without a writable cache the font is fetched again next time.
        }
        return body;
      }
      why = `answered ${res.status} without fonts`;
    } catch (error) {
      why = (error as Error).message;
    }
    if (attempt === 3) throw new BrandError(`${url}: ${why}. Check the network, or name font files of the brand under fonts in design/kit.yaml`);
    await sleep(attempt * 2000);
  }
}

async function family(name: string, weights: number[], spec: FontSource | undefined, root: string, faces: Map<string, string>) {
  if (spec?.files) {
    for (const [weight, file] of Object.entries(spec.files)) {
      const path = inside(root, file, join(root, "design"));
      if (!existsSync(path)) throw new BrandError(`the font file ${file} of ${name} is not there: put it in design/ or correct design/kit.yaml`);
      faces.set(`${name} ${weight}`, `@font-face{font-family:"${name}";font-weight:${Number(weight)};src:url(data:font/woff2;base64,${readFileSync(path).toString("base64")}) format("woff2");font-display:swap}`);
    }
    return name;
  }
  const shown = spec?.substitute ?? name;
  const sizes = [...new Set(weights.length ? weights : [400])].sort((a, b) => a - b);
  const axes = spec?.slants ? `ital,wght@${[0, 1].flatMap((i) => sizes.map((s) => `${i},${s}`)).join(";")}` : `wght@${sizes.join(";")}`;
  const address = spec?.css ?? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(shown).replaceAll("%20", "+")}:${axes}&display=swap`;
  const key = `${shown} ${sizes.join(" ")}`;
  if (faces.has(key)) return shown;
  const css = (await download(address, (body) => body.includes(".woff2"))).toString("utf8");
  const blocks: string[] = [];
  // Google serves one block per script, named in a comment; Slovak and Czech need the first two.
  for (const [, script, block = ""] of css.matchAll(/(?:\/\*\s*([\w-]+)\s*\*\/\s*)?(@font-face\s*{[^}]*})/g)) {
    if (!spec?.css && script && script !== "latin" && script !== "latin-ext") continue;
    const url = block.match(/url\(['"]?([^'")]+\.woff2)['"]?\)/)?.[1];
    const weight = block.match(/font-weight:\s*(\d+)/)?.[1] ?? "400";
    const slanted = /font-style:\s*italic/.test(block);
    if (!url || (!spec?.slants && slanted !== Boolean(spec?.italic))) continue;
    const data = (await download(url.startsWith("//") ? `https:${url}` : url)).toString("base64");
    const range = block.match(/unicode-range:[\sUu0-9A-Fa-f?+,-]+(?=[;}])/)?.[0];
    blocks.push(`@font-face{font-family:"${shown}";font-weight:${weight};${spec?.slants && slanted ? "font-style:italic;" : ""}${range ? `${range};` : ""}src:url(data:font/woff2;base64,${data}) format("woff2");font-display:swap}`);
  }
  if (!blocks.length) throw new BrandError(`${address} has no font files`);
  faces.set(key, blocks.join(""));
  return shown;
}

const roles = (look: Look): (TypeSpec | null)[] => [look.type.heading, look.type.body, look.type.accent];

// The names the families of a kit have in the page. One family can serve two roles, so it is loaded once with the weights of both.
// A page can show several brands: where one has other files under a name already taken, its family gets a name of its own.
export async function fonts(root: string, look: Look, faces: Map<string, string>): Promise<Map<string, string>> {
  const names = new Map<string, string>(), own = new Map<string, string>();
  for (const type of roles(look)) {
    if (!type?.family || names.has(type.family)) continue;
    const weights = roles(look).flatMap((t) => (t?.family === type.family ? t.weights : []));
    names.set(type.family, await family(type.family, weights, look.fonts[type.family], root, own));
  }
  // The styles of this brand, gathered by the family name they give.
  const blocks = new Map<string, string>(), given = new Map(names);
  for (const css of own.values()) {
    const shown = css.match(/font-family:"([^"]+)"/)?.[1] as string;
    blocks.set(shown, (blocks.get(shown) ?? "") + css);
  }
  for (const [shown, css] of blocks) {
    const under = (alias: string) => css.replaceAll(`font-family:"${shown}"`, `font-family:"${alias}"`);
    let alias = shown;
    for (let n = 2; faces.has(alias) && faces.get(alias) !== under(alias); n++) alias = `${shown} ${n}`;
    faces.set(alias, under(alias));
    for (const [wanted, name] of given) if (name === shown) names.set(wanted, alias);
  }
  return names;
}
