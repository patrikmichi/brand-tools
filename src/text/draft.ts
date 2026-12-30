// A draft file: its rules, its tags and what is made from it.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { stringify } from "yaml";
import { writable } from "../brand/paths.ts";
import { BrandError, type Problem } from "../brand/problem.ts";
import { loadContent } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { checkDraft, countWords } from "../check/draft.ts";
import { renderPosts, type Picture } from "../render/render.ts";
import { draftSchema, type Draft } from "../schemas/draft.ts";
import type { Post } from "../schemas/samples.ts";

export interface Review {
  problems: Problem[];
  notes: Problem[];
  // Length and format are computed, the rest the writer gives.
  tags: { topic?: string; hook?: string; cta?: string; format: string; length: number };
}

export const tags = ({ topic, hook, cta, format, caption }: Draft): Review["tags"] => ({
  ...(topic ? { topic } : {}), ...(hook ? { hook } : {}), ...(cta ? { cta } : {}), format, length: countWords(caption).length,
});

export function review(root: string, file: string) {
  const rules = loadContent(root), parsed = loadYaml(root, file, draftSchema);
  const finished = parsed.data.status === "approved" || parsed.file.startsWith("vault/04-final-content/");
  const report = checkDraft(parsed.data, rules, finished);
  const at = (list: typeof report.problems) => list.map((i) => parsed.problem(i.path, i.message));
  return { draft: parsed.data, review: { problems: at(report.problems), notes: at(report.notes), tags: tags(parsed.data) } satisfies Review };
}

const post = (draft: Draft): Post | undefined => {
  const slides = draft.format === "reel" ? (draft.cover ? [draft.cover] : []) : draft.slides ?? [];
  const format = draft.format === "reel" || draft.format === "story" ? "story" : "post";
  if (!slides.length) return undefined;
  return { name: draft.format === "reel" ? "cover" : draft.format, format, ...(draft.format === "carousel" ? { carousel: true } : {}), ...(draft.series ? { series: draft.series } : {}), slides };
};

// The caption, the script of a reel and the pictures, into `out`. A draft with problems gives nothing.
export async function produce(root: string, file: string, out: string): Promise<{ files: string[]; pictures: Picture[] }> {
  const { draft, review: { problems } } = review(root, file);
  if (problems.length) throw new BrandError(`the draft has problems:\n${problems.map((p) => `${p.file}:${p.line} ${p.message}`).join("\n")}`);
  mkdirSync(out, { recursive: true });
  const files: string[] = [];
  const write = (name: string, text: string) => {
    writeFileSync(writable(join(out, name)), text);
    files.push(join(out, name));
  };
  write("caption.txt", `${draft.caption.trim()}${draft.hashtags?.length ? `\n\n${draft.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}` : ""}\n`);
  if (draft.script) write("script.md", `# ${draft.title}\n\n| Said | Large | Seen |\n|---|---|---|\n${draft.script.map((l) => `| ${l.say} | ${l.big ?? ""} | ${l.shot ?? ""} |`).join("\n")}\n`);
  const made = post(draft);
  if (!made) return { files, pictures: [] };
  write("posts.yaml", stringify([made]));
  const pictures = await renderPosts(root, [made], { out, base: dirname(join(root, file)) });
  return { files, pictures };
}
