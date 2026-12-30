// Reads the results of the month before and sums them up for the next plan.
import { existsSync } from "node:fs";
import { inside } from "../brand/paths.ts";
import { loadYaml } from "../brand/yaml.ts";
import { resultsSchema, type Results } from "../schemas/results.ts";

export interface Group { name: string; posts: number; medians: Record<string, number> }
export interface Summary { file: string; month: string; posts: number; totals: Record<string, number>; pillars: Group[]; formats: Group[]; best: { title: string; metric: string; value: number; link?: string }[] }

export function previousMonth(date: string): string {
  const [year, month] = date.split("-").map(Number) as [number, number];
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

// The file of the month before `date`, where the content plan keeps it.
export const resultsFile = (root: string, date: string) =>
  ["yaml", "json"].map((kind) => `vault/06-content-plan/results-${previousMonth(date)}.${kind}`).find((file) => existsSync(inside(root, file)));

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[middle] as number) : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
};

function groups(posts: Results["posts"], by: "pillar" | "format", metrics: string[]): Group[] {
  const names = [...new Set(posts.map((p) => p[by]).filter((n): n is string => Boolean(n)))];
  return names.map((name) => {
    const own = posts.filter((p) => p[by] === name);
    const medians = metrics.flatMap((metric) => {
      const values = own.map((p) => p.metrics[metric]).filter((v): v is number => typeof v === "number");
      return values.length ? [[metric, median(values)] as const] : [];
    });
    return { name, posts: own.length, medians: Object.fromEntries(medians) };
  }).sort((a, b) => b.posts - a.posts);
}

export function summarize(root: string, file: string): Summary {
  const { data, file: shownAs } = loadYaml(root, file, resultsSchema);
  const metrics = [...new Set(data.posts.flatMap((p) => Object.keys(p.metrics)))];
  const totals: Record<string, number> = {};
  for (const post of data.posts) for (const [name, value] of Object.entries(post.metrics)) if (value !== null) totals[name] = (totals[name] ?? 0) + value;
  const metric = ["reach", "views", "saves", "opens"].find((m) => m in totals) ?? Object.keys(totals)[0];
  const best = metric ? data.posts.flatMap((p) => {
    const value = p.metrics[metric];
    return typeof value === "number" ? [{ title: p.title, metric, value, ...(p.link ? { link: p.link } : {}) }] : [];
  }).sort((a, b) => b.value - a.value).slice(0, 3) : [];
  return { file: shownAs, month: data.month, posts: data.posts.length, totals, pillars: groups(data.posts, "pillar", metrics), formats: groups(data.posts, "format", metrics), best };
}
