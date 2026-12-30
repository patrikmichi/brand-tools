// `brand update`: brings the shared skills of a brand to the installed version.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { inside, writable } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { CLIENTS, compareSkills, hash, INSTALL, newer, PACKAGE, PINNED, RECORD, sharedSkills, type SkillRecord } from "./skills.ts";

export interface Updated { version: string; folder: string; written: string[]; removed: string[]; kept: string[] }

// Only the version is changed, so that whatever else a person wrote there stays.
function pin(root: string, version: string): string[] {
  const pinned = new RegExp(`(${PACKAGE}@)\\d+\\.\\d+\\.\\d+[\\w.+-]*`, "g");
  return PINNED.filter((path) => {
    const file = inside(root, path);
    if (!existsSync(file)) return false;
    const text = readFileSync(file, "utf8"), next = text.replace(pinned, `$1${version}`);
    if (next !== text) writeFileSync(writable(file), next);
    return next !== text;
  });
}

const empty = (folder: string) => existsSync(folder) && !readdirSync(folder).length;

export function update(root: string, shared = sharedSkills()): Updated {
  // Every path is looked at before anything is written, so that a link stops the update as a whole.
  const { record, files, dropped } = compareSkills(root, shared), target = writable(inside(root, RECORD));
  if (record && newer(record.version, shared.version)) throw new BrandError(`this brand uses version ${record.version} and this computer has ${shared.version}: run ${INSTALL}, then brand update`);
  const next: SkillRecord = { version: shared.version, files: {} }, written: string[] = [], removed: string[] = [];
  for (const { path, state, text } of files) {
    if (state === "changed") {
      const before = record?.files[path];
      if (before) next.files[path] = before;
      continue;
    }
    next.files[path] = hash(text);
    if (state === "same") continue;
    mkdirSync(dirname(inside(root, path)), { recursive: true });
    writeFileSync(inside(root, path), text);
    written.push(path);
  }
  for (const { path, state } of dropped) {
    if (state === "changed") continue;
    rmSync(inside(root, path), { force: true });
    removed.push(path);
    for (let folder = dirname(path); !CLIENTS.some((c) => c === folder) && empty(inside(root, folder)); folder = dirname(folder)) rmdirSync(inside(root, folder));
  }
  written.push(...pin(root, shared.version));
  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (!existsSync(target) || hash(readFileSync(target, "utf8")) !== hash(text)) writeFileSync(target, text);
  return { version: shared.version, folder: shared.folder, written, removed, kept: [...files, ...dropped].filter((f) => f.state === "changed").map((f) => f.path) };
}
