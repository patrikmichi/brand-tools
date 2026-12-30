// Collects what happened from the sources of a brand and puts reports of one story together.
// It finds stories and links. Whoever writes the post reads the articles; a title alone is not a source.
import { BrandError } from "../brand/problem.ts";
import { FILES } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { newsSchema } from "../schemas/systems.ts";
import { collect } from "./collect.ts";
import { stories, type Story } from "./stories.ts";

export interface News { since: string; reports: number; sources: number; answered: number; silent: { name: string; why: string }[]; stories: Story[]; pages: string[] }

export async function news(root: string, { days = 2, top = 15 }: { days?: number; top?: number } = {}): Promise<News> {
  if (!(days > 0) || !(top > 0)) throw new BrandError("days and top are numbers above 0");
  const { sources, pages = [] } = loadYaml(root, FILES.news, newsSchema).data, since = new Date(Date.now() - days * 86_400_000);
  const results = await Promise.allSettled(sources.map((s) => collect(s, since)));
  const items = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const silent = results.flatMap((r, i) => (r.status === "rejected" ? [{ name: sources[i]?.name ?? "", why: r.reason instanceof Error ? r.reason.message : String(r.reason) }] : []));
  return { since: since.toISOString().slice(0, 10), reports: items.length, sources: sources.length, answered: sources.length - silent.length, silent, stories: stories(items).slice(0, top), pages };
}
