// What a person has still to decide or to write, outside the kit.
import { existsSync } from "node:fs";
import { inside } from "../brand/paths.ts";
import { FILES, loadBrand, loadPublishing } from "../brand/repo.ts";
import { loadText, loadYaml } from "../brand/yaml.ts";
import { newsSchema } from "../schemas/systems.ts";
import { undecided } from "./kit.ts";

// Explanations stand in comments; a file with nothing but those and headings says nothing yet.
const written = (text: string) => text.replace(/^---\n[\s\S]*?\n---$/m, "").replace(/<!--[\s\S]*?-->/g, "").split("\n").some((line) => line.trim() && !line.startsWith("#"));

const unwritten = (root: string, files: string[]) => files.filter((file) => existsSync(inside(root, file)) && !written(loadText(root, file))).map((file) => `${file}: nothing written yet`);

export function openBrand(root: string): string[] {
  const { data } = loadBrand(root);
  return [...undecided(data), ...(data.channels.length ? [] : ["channels"])].map((path) => `${FILES.brand}: ${path}`);
}

export function openStrategy(root: string): string[] {
  const publishing = existsSync(inside(root, FILES.publishing)) ? loadPublishing(root).data : undefined;
  const empty = publishing && !publishing.week.length && !publishing.event_days?.length;
  return [
    ...unwritten(root, [FILES.strategy, "strategy/audience.md", "strategy/pillars.md"]),
    ...(empty ? [`${FILES.publishing}: week, so nothing is planned`] : []),
    ...unwritten(root, [FILES.writing, "writing/vocabulary.md", FILES.examples]),
  ];
}

export const openDesign = (root: string) => unwritten(root, [FILES.design]);

export function openSystems(root: string): string[] {
  if (!loadBrand(root).data.systems.includes("news") || !existsSync(inside(root, FILES.news))) return [];
  return loadYaml(root, FILES.news, newsSchema).data.sources.length ? [] : [`${FILES.news}: sources`];
}
