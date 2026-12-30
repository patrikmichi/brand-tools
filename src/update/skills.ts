// The skills every brand shares: which files they are, and how those in a brand repository compare with them.
// Claude reads .claude/skills, Codex .agents/skills. Both get the same files as copies, because Windows needs rights for links.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { inside, writable } from "../brand/paths.ts";
import { BrandError, ProblemError, type Problem } from "../brand/problem.ts";
import { loadBrand } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { SYSTEMS } from "../schemas/brand.ts";

export const CLIENTS = [".agents/skills", ".claude/skills"] as const;
// Says which version wrote the shared skills and what each file was then, so that a change by hand shows. It is saved with the brand.
export const RECORD = ".brand-tools.json";

const packaged = fileURLToPath(new URL("../..", import.meta.url));
const manifest = JSON.parse(readFileSync(join(packaged, "package.json"), "utf8")) as { name: string; version: string };
export const PACKAGE = manifest.name, VERSION = manifest.version;
export const INSTALL = `npm install -g ${PACKAGE}@latest`;
// The MCP settings of a brand start the version that wrote its skills.
export const PINNED = [".mcp.json", ".codex/config.toml"];

export interface Shared { version: string; folder: string; files: Map<string, string> }

// Documents of the package that a skill needs; they have one source.
const DOCUMENTS: Record<string, string> = {
  "start/references/brand-repository.md": "docs/brand-repository.md",
  "visuals/references/layout-rules.md": "docs/layout-rules.md",
  "send/references/upload-plan.md": "docs/upload-plan.md",
};

// Git and editors on Windows change line endings; that is no change by hand.
const normal = (text: string) => text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");

// The files of the installed version, by their path under a skills folder.
export function sharedSkills(): Shared {
  const folder = join(packaged, "skills"), files = new Map<string, string>();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files.set(relative(folder, path).split(sep).join("/"), normal(readFileSync(path, "utf8")));
  }
  for (const [name, path] of Object.entries(DOCUMENTS)) files.set(name, normal(readFileSync(join(packaged, path), "utf8")));
  return { version: manifest.version, folder, files };
}

export const hash = (text: string) => createHash("sha256").update(normal(text)).digest("hex");

// Only files of skills, so that a record can never name another file of the brand. Every part of the path begins with a
// letter, a number or a line, which leaves no room for `..` in any spelling.
export const isSkillName = (name: string) => name.split("/").every((part, _, all) => all.length > 1 && /^\w[\w.-]*$/.test(part));
const isSkillFile = (path: string) => CLIENTS.some((client) => path.startsWith(`${client}/`) && isSkillName(path.slice(client.length + 1)));

const recordSchema = z.strictObject({
  version: z.string().regex(/^\d+\.\d+\.\d+/),
  files: z.record(z.string().refine(isSkillFile, "a file of a skill"), z.string().regex(/^[0-9a-f]{64}$/)),
});
export type SkillRecord = z.infer<typeof recordSchema>;

export function readRecord(root: string): SkillRecord | undefined {
  if (!existsSync(inside(root, RECORD))) return undefined;
  try {
    return loadYaml(root, RECORD, recordSchema).data;
  } catch (error) {
    if (error instanceof ProblemError) throw new BrandError(`${RECORD} cannot be read: bring back its last saved version from git and run brand update again. It is what tells files of an earlier version from files changed by hand; without it both are left as they are`);
    throw error;
  }
}

// `outdated` is as an earlier version wrote it, `changed` differs from everything a version wrote there.
export type State = "same" | "missing" | "outdated" | "changed";
export interface Compared {
  record: SkillRecord | undefined;
  files: { path: string; state: State; text: string }[];
  // Written by an earlier version and no longer shared, or of a system the brand no longer lists.
  dropped: { path: string; state: "outdated" | "changed" }[];
}

// No part of the path may be a link, also not one that stays in the brand: the two clients would share files, or a folder
// that is not of the skills would get them.
function unlinked(root: string, path: string): string {
  path.split("/").reduce((folder, part) => writable(join(folder, part)), root);
  return inside(root, path);
}

export function compareSkills(root: string, shared: Shared): Compared {
  // What the record could not hold is not written: the next run would refuse the record.
  const unfit = [...shared.files.keys()].filter((name) => !isSkillName(name));
  if (unfit.length) throw new BrandError(`this version shares files that cannot be written: ${unfit.join(", ")}. A name has letters, numbers, dots, dashes and lines only`);
  const record = readRecord(root), used = loadBrand(root).data.systems;
  const unused = SYSTEMS.filter((name) => !used.includes(name)).map((name) => `${name}/`);
  const onDisk = (path: string) => {
    const file = unlinked(root, path);
    return existsSync(file) ? hash(readFileSync(file, "utf8")) : undefined;
  };
  const files = CLIENTS.flatMap((client) => [...shared.files].filter(([name]) => !unused.some((u) => name.startsWith(u))).map(([name, text]) => {
    const path = `${client}/${name}`, found = onDisk(path);
    const state: State = found === undefined ? "missing" : found === hash(text) ? "same" : found === record?.files[path] ? "outdated" : "changed";
    return { path, state, text };
  }));
  const wanted = new Set(files.map((f) => f.path));
  const dropped = Object.entries(record?.files ?? {}).flatMap(([path, written]) => {
    const found = wanted.has(path) ? undefined : onDisk(path);
    return found === undefined ? [] : [{ path, state: found === written ? "outdated" as const : "changed" as const }];
  });
  return { record, files, dropped };
}

const numbers = (version: string) => version.split(/[.-]/).slice(0, 3).map(Number);
export const newer = (a: string, b: string) => {
  const [x, y] = [numbers(a), numbers(b)], at = x.findIndex((n, i) => n !== y[i]);
  return at >= 0 && (x[at] as number) > (y[at] as number);
};

// For `brand check`: a problem is what `brand update` mends, open is what somebody changed on purpose.
export function checkSkills(root: string, shared = sharedSkills()): { problems: Problem[]; open: string[] } {
  const { record, files, dropped } = compareSkills(root, shared);
  if (!record && files.every((f) => f.state === "missing")) return { problems: [], open: ["the shared skills are not here yet: run brand update"] };
  const open = [...files, ...dropped].filter((f) => f.state === "changed").map((f) => `${f.path}: changed by hand, brand update leaves it alone`);
  const stale = [...files.filter((f) => f.state === "missing" || f.state === "outdated"), ...dropped.filter((f) => f.state === "outdated")];
  if (!stale.length) return { problems: [], open };
  const help = record && newer(record.version, shared.version) ? `they are of version ${record.version}: run ${INSTALL}` : "run brand update";
  const names = [...new Set(stale.map((f) => f.path.split("/")[2]))].sort().join(", ");
  return { problems: [{ file: RECORD, line: 1, message: `shared skills differ from version ${shared.version} (${names}): ${help}` }], open };
}
