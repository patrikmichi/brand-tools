// Every path a brand names is followed to where it really leads, so that neither `..` nor a link reaches outside.
import { existsSync, lstatSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { BrandError } from "./problem.ts";

export const contains = (root: string, path: string) => {
  const step = relative(root, path);
  return step === "" || (step !== ".." && !step.startsWith(`..${sep}`) && !isAbsolute(step));
};

const linked = (path: string) => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

// The real path of `path`, also when its last parts do not exist yet. A link that points nowhere is refused.
export function real(path: string): string {
  if (existsSync(path)) return realpathSync.native(path);
  if (linked(path)) throw new BrandError(`${path} is a link that leads nowhere: remove it`);
  const parent = dirname(path);
  return parent === path ? path : join(real(parent), basename(path));
}

// `path` counted from `base`, a folder inside `root`.
export function inside(root: string, path: string, base = root): string {
  const full = resolve(base, path);
  if (!contains(real(root), real(full))) throw new BrandError(`${path} leads outside ${root}: use a file inside the brand, without links that leave it`);
  return full;
}

// A file that is about to be written may not be a link: it would be written somewhere else.
export function writable(path: string): string {
  if (linked(path)) throw new BrandError(`${path} is a link: remove it, nothing is written through links`);
  return path;
}

// For output: forward slashes on every system.
export const shown = (root: string, file: string) => (contains(root, file) ? relative(root, file) || "." : file).split(sep).join("/");
