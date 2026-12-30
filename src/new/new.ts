// `brand new`: writes the files of template/ into an empty folder, then the shared skills, and starts its git history.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { BrandError } from "../brand/problem.ts";
import { brandSchema, type BrandFile } from "../schemas/brand.ts";
import { PACKAGE, VERSION } from "../update/skills.ts";
import { update } from "../update/update.ts";

export interface Options { slug: string; folder: string; name?: string | undefined; languages?: string[] | undefined; timezone?: string | undefined; systems?: string[] | undefined }

const template = fileURLToPath(new URL("../../template", import.meta.url));

const titled = (slug: string) => slug.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());

function brand({ slug, name = titled(slug), languages = ["en"], timezone = new Intl.DateTimeFormat().resolvedOptions().timeZone, systems = [] }: Options): BrandFile {
  if (/[\r\n]/.test(name)) throw new BrandError("the name is one line");
  const found = brandSchema.safeParse({ format: 1, name, slug, kind: null, languages, timezone, channels: [], systems });
  if (!found.success) throw new BrandError(found.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n"));
  return found.data;
}

// A package holds no file such as .gitignore as it is, so a name of the template that begins with `_` begins with a dot.
export const target = (path: string) => path.split("/").map((part) => part.replace(/^_/, ".")).join("/");

export function create(options: Options): { folder: string; files: string[] } {
  const made = brand(options), { folder } = options;
  if (existsSync(folder) && (!statSync(folder).isDirectory() || readdirSync(folder).length)) throw new BrandError(`${folder} is not an empty folder: nothing was written`);
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
  } catch {
    throw new BrandError("git is not installed: install it, then run brand new again");
  }
  const values: Record<string, string> = {
    name: made.name, nameYaml: JSON.stringify(made.name), slug: made.slug, languages: made.languages.join(", "), language: made.languages[0] as string,
    timezone: made.timezone, systems: made.systems.join(", "), package: PACKAGE, version: VERSION,
  };
  const known = new RegExp(`%(${Object.keys(values).join("|")})%`, "g"), files: string[] = [];
  for (const entry of readdirSync(template, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const source = relative(template, join(entry.parentPath, entry.name)).split(sep).join("/");
    // A system the brand does not use brings no file.
    if (dirname(source) === "systems" && !(made.systems as string[]).includes(basename(source, ".yaml"))) continue;
    const path = target(source);
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), readFileSync(join(template, source), "utf8").replace(/\r\n/g, "\n").replace(known, (_, key: string) => values[key] as string), { flag: "wx" });
    files.push(path);
  }
  files.push(...update(folder).written);
  execFileSync("git", ["init", "--quiet", "--initial-branch=main"], { cwd: folder });
  return { folder, files: files.sort() };
}
