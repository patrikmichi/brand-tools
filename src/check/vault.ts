// Checks the notes and drafts of vault/: their fields, and that a finished one has its tags and keeps the rules.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { inside, shown } from "../brand/paths.ts";
import type { Problem } from "../brand/problem.ts";
import { loadContent } from "../brand/repo.ts";
import { loadNote, loadYaml } from "../brand/yaml.ts";
import { draftSchema, noteSchema, STAGES, type Stage } from "../schemas/draft.ts";
import { attempt } from "./attempt.ts";
import { checkDraft, isFinished, missingTags, type Rules } from "./draft.ts";
import { slideChecker } from "./samples.ts";

export interface VaultFile { path: string; stage: Stage }

// Every note and draft, as paths from the root of the brand.
export function vaultFiles(root: string, stages: readonly Stage[] = STAGES): VaultFile[] {
  return stages.flatMap((stage) => {
    const folder = inside(root, join("vault", stage));
    if (!existsSync(folder)) return [];
    return readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((e) => !e.isDirectory() && /\.(md|ya?ml)$/.test(e.name))
      .map((e) => ({ path: shown(root, join(e.parentPath, e.name)), stage }))
      .sort((a, b) => a.path.localeCompare(b.path));
  });
}

function checkFile(root: string, { path, stage }: VaultFile, rules: Rules): Problem[] {
  const final = stage === "04-final-content";
  if (path.endsWith(".md")) {
    const note = loadNote(root, path, noteSchema);
    return final ? missingTags(note.data).map((tag) => note.problem([], `a finished draft needs its ${tag}`)) : [];
  }
  // An approved draft is finished wherever it lies; other YAML, such as results, is no draft.
  if (stage !== "03-drafts" && !final && (loadYaml(root, path, z.unknown()).data as { status?: unknown }).status !== "approved") return [];
  const draft = loadYaml(root, path, draftSchema), finished = final || isFinished(draft.data);
  if (!finished) return [];
  const wrong = slideChecker(root);
  const slides = [...(draft.data.slides ?? []).map((slide, i) => ({ slide, at: ["slides", i] })), ...(draft.data.cover ? [{ slide: draft.data.cover, at: ["cover"] }] : [])];
  return [
    ...checkDraft(draft.data, rules, finished).problems.map((p) => draft.problem(p.path, p.message)),
    ...slides.flatMap(({ slide, at }) => wrong(slide).map((message) => draft.problem(at, message))),
  ];
}

export function checkVault(root: string): Problem[] {
  // The rules are read only when there is something to hold against them.
  const files = vaultFiles(root);
  if (!files.length) return [];
  const rules = loadContent(root);
  return files.flatMap((file) => attempt(file.path, () => checkFile(root, file, rules)));
}
