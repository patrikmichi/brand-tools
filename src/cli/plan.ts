import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { inside } from "../brand/paths.ts";
import { due, type Due } from "../plan/index.ts";
import { brandRoot, print, type Command } from "./command.ts";

const numbers = (values: Record<string, number>) => Object.entries(values).map(([k, v]) => `${k} ${v}`).join(", ");

export function describe(found: Due): string {
  const lines = found.slots.map((s) => `${s.date} ${s.day} ${s.time}  ${s.format.padEnd(8)}  ${s.pillar}${s.series ? `, ${s.series}` : ""}${s.note ? `  (${s.note})` : ""}`);
  if (!found.active) lines.push("the publishing plan is not active");
  else if (!lines.length) lines.push("nothing is planned in these days");
  for (const r of found.event_days) lines.push(`on an event day, ${r.when}: ${r.format}, ${r.pillar}${r.if ? `, if ${r.if}` : ""}`);
  if (found.events.length) lines.push("", "Coming:", ...found.events.map((e) => `${e.date}  ${e.name}, ${e.in_days > 0 ? `in ${e.in_days} days` : "now"}${e.note ? `  (${e.note})` : ""}`));
  const r = found.results;
  if (r) {
    lines.push("", `Results of ${r.month} (${r.file}): ${r.posts} posts, ${numbers(r.totals)}`);
    for (const [label, groups] of [["pillar", r.pillars], ["format", r.formats]] as const) for (const g of groups) lines.push(`  ${label} ${g.name}: ${g.posts} posts, median ${numbers(g.medians)}`);
    for (const b of r.best) lines.push(`  best: ${b.title}, ${b.metric} ${b.value}`);
  }
  return lines.join("\n");
}

export const plan: Command = {
  usage: "plan [--days 14] [--from date] [--results file]",
  does: "what is due, coming events and last month's results",
  run(args) {
    const { values } = parseArgs({ args, options: { days: { type: "string" }, from: { type: "string" }, results: { type: "string" }, brand: { type: "string" } } });
    const root = brandRoot(values.brand), results = values.results ? inside(root, resolve(values.results)) : undefined;
    print(describe(due(root, { days: Number(values.days ?? 14), from: values.from, results })));
    return 0;
  },
};
