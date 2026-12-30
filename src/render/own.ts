// Templates and styles that only one brand has, in its visuals/templates/. They are code: they run when its pictures are drawn.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { inside, shown } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import type { DraftSlide } from "../schemas/draft.ts";
import type { Look } from "../brand/repo.ts";

export interface Tools {
  esc: (value: unknown) => string;
  title: (value: string) => string;
  chips: (list?: string[]) => string;
  // A file named by a slide, looked for beside the posts and in design/.
  find: (file: string) => string;
  story: boolean;
  look: Look;
}
// `pale` names templates that stand on the light ground.
export interface Templates { pale?: string[]; draw: (slide: DraftSlide, tools: Tools) => string | undefined }

const folder = (root: string) => inside(root, join("visuals", "templates"));

export const templateFiles = (root: string): string[] => {
  const dir = folder(root);
  return existsSync(dir) ? readdirSync(dir).filter((f) => /\.(ts|mjs|js|css)$/.test(f)).sort().map((f) => shown(root, inside(root, f, dir))) : [];
};

export async function ownTemplates(root: string): Promise<{ templates: Templates | undefined; css: string }> {
  const files = templateFiles(root).map((f) => join(root, f));
  const css = files.filter((f) => f.endsWith(".css")).map((f) => readFileSync(f, "utf8")).join("");
  const entry = files.find((f) => /[\\/]templates\.(ts|mjs|js)$/.test(f));
  if (!entry) return { templates: undefined, css };
  // The time of the change makes a running server read an edited file again.
  const module = (await import(`${pathToFileURL(entry).href}?changed=${statSync(entry).mtimeMs}`)) as Partial<Templates>;
  if (typeof module.draw !== "function") throw new BrandError(`${shown(root, entry)} has to export a draw function`);
  return { templates: { draw: module.draw, ...(module.pale ? { pale: module.pale } : {}) }, css };
}
