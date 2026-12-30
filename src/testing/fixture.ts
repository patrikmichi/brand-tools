// A copy of the sample brand in a temporary folder, with its font files from the development dependency.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const FIXTURES = join(import.meta.dirname, "..", "..", "fixtures");
export const temporary = (name = "brand") => mkdtempSync(join(tmpdir(), `${name}-`));

export function sampleBrand(folder = join(temporary(), "lantern-works")): string {
  cpSync(join(FIXTURES, "sample"), folder, { recursive: true });
  const inter = dirname(createRequire(import.meta.url).resolve("@fontsource/inter/package.json"));
  for (const weight of [400, 700]) cpSync(join(inter, "files", `inter-latin-${weight}-normal.woff2`), join(folder, "design", "fonts", `inter-${weight}.woff2`));
  change(folder, "design/kit.yaml", "fonts: {}", 'fonts:\n  Inter:\n    files: { "400": fonts/inter-400.woff2, "700": fonts/inter-700.woff2 }');
  return folder;
}

export function change(root: string, file: string, find: string, replace: string): void {
  const path = join(root, file), text = readFileSync(path, "utf8").replace(/\r\n/g, "\n");
  if (!text.includes(find)) throw new Error(`${file} has no ${find}`);
  writeFileSync(path, text.replace(find, () => replace));
}
