// The stages of vault/: a new note, moving between stages with links kept, and a list of what waits.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, posix } from "node:path";
import { inside, shown, writable } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { parseNote } from "../brand/yaml.ts";
import { vaultFiles } from "../check/vault.ts";
import { noteSchema, STAGES, type Stage } from "../schemas/draft.ts";

export const stageOf = (name: string): Stage => {
  const found = STAGES.find((s) => s === name || s.slice(3) === name);
  if (!found) throw new BrandError(`${name} is no stage: ${STAGES.join(", ")}`);
  return found;
};

const slug = (title: string) => title.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "note";

// Writes what was said as it was said.
export function newNote(root: string, text: string, { title, stage = "00-inbox" }: { title?: string | undefined; stage?: string | undefined } = {}): string {
  const folder = join("vault", stageOf(stage)), name = slug(title ?? text.split(/\s+/).slice(0, 6).join(" "));
  let file = join(folder, `${name}.md`);
  for (let i = 2; existsSync(inside(root, file)); i++) file = join(folder, `${name}-${i}.md`);
  const path = inside(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${title ? `# ${title}\n\n` : ""}${text.trim()}\n`, { flag: "wx" });
  return shown(root, path);
}

const bare = (path: string) => path.replace(/\.md$/i, "").toLowerCase();

// A wiki link with a path names the note by the end of its path; one with only a name follows the note by itself.
function wiki(text: string, from: string, to: string): string {
  return text.replace(/\[\[([^\]|#\n]+)([#|][^\]\n]*)?\]\]/g, (whole, target: string, rest = "") => {
    const wanted = bare(target.trim());
    if (!wanted.includes("/") || !`/${bare(from)}`.endsWith(`/${wanted}`)) return whole;
    const depth = wanted.split("/").length, next = to.replace(/\.md$/i, "").split("/").slice(-depth).join("/");
    return `[[${next}${rest}]]`;
  });
}

// A percent sign that begins no code is part of the name.
const decoded = (path: string) => path.replace(/(%[0-9a-f]{2})+/gi, (codes) => {
  try {
    return decodeURI(codes);
  } catch {
    return codes;
  }
});

// `[text](relative/path.md)`: `before` and `after` are where the file that holds the link was and is.
function links(text: string, before: string, after: string, from: string, to: string): string {
  return text.replace(/(\]\()(<[^>\n]+>|[^)\s]+)(\s+"[^"\n]*")?\)/g, (whole, open: string, raw: string, title = "") => {
    const pointed = raw.startsWith("<") ? raw.slice(1, -1) : raw;
    if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(pointed)) return whole;
    const [path = "", anchor] = pointed.split(/(?=#)/), target = posix.normalize(posix.join(posix.dirname(before), decoded(path)));
    if (target !== from && before === after) return whole;
    const next = posix.relative(posix.dirname(after), target === from ? to : target);
    return `${open}${encodeURI(next)}${anchor ?? ""}${title})`;
  });
}

// Moves a note or a draft to another stage and corrects every link to it and in it.
export function moveNote(root: string, file: string, stage: string): { from: string; to: string; changed: string[] } {
  const from = shown(root, inside(root, file)), parts = from.split("/");
  if (parts[0] !== "vault" || parts.length < 3 || !STAGES.includes(parts[1] as Stage)) throw new BrandError(`${file} is not in a stage of vault/`);
  const to = ["vault", stageOf(stage), ...parts.slice(2)].join("/");
  if (to === from) return { from, to, changed: [] };
  if (!existsSync(inside(root, from))) throw new BrandError(`${from} is not there`);
  if (existsSync(inside(root, to))) throw new BrandError(`${to} is there already: rename one of the two`);
  const changed: string[] = [];
  const notes = vaultFiles(root).map((f) => f.path).filter((p) => extname(p) === ".md");
  // Every note is looked at before anything moves, so that a link leading out stops the move as a whole.
  for (const note of notes) writable(inside(root, note));
  // All new texts are made before the note moves, so that a failure leaves everything as it was.
  const rewrites = notes.flatMap((before) => {
    const after = before === from ? to : before, text = readFileSync(inside(root, before), "utf8");
    const next = links(wiki(text, from, to), before, after, from, to);
    return next === text ? [] : [{ after, next }];
  });
  mkdirSync(dirname(inside(root, to)), { recursive: true });
  renameSync(inside(root, from), inside(root, to));
  for (const { after, next } of rewrites) {
    writeFileSync(inside(root, after), next);
    changed.push(after);
  }
  return { from, to, changed };
}

export interface Waiting { file: string; stage: Stage; title: string; open: string[] }

// What is not finished yet: everything before the final stage, with the places a person has to fill.
export function waiting(root: string): Waiting[] {
  return vaultFiles(root, ["00-inbox", "01-raw-ideas", "02-developed-ideas", "03-drafts"]).map(({ path, stage }) => {
    const text = readFileSync(inside(root, path), "utf8").replace(/\r\n/g, "\n");
    let title = text.match(/^# (.+)$/m)?.[1] ?? text.match(/^title: ["']?(.*?)["']?$/m)?.[1];
    if (!title && path.endsWith(".md")) {
      try {
        const note = parseNote(text, noteSchema, path);
        title = note.data.title ?? note.body.trim().split("\n")[0]?.slice(0, 80);
      } catch {
        // `brand check` names what is wrong with it; here it still shows by its file.
      }
    }
    return { file: path, stage, title: title || basename(path), open: [...text.matchAll(/\[\p{Lu}+:[^\]\n]*\]/gu)].map((m) => m[0]) };
  });
}
