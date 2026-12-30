import { basename, extname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { findBrand } from "../brand/repo.ts";
import { gpx as draw } from "../gpx/index.ts";
import { describe } from "../gpx/report.ts";
import { news as collect, type News } from "../news/index.ts";
import { brandRoot, print, UsageError, type Command } from "./command.ts";

export function tell(brand: string, found: News): string {
  const lines = [`# ${brand}: ${found.reports} reports since ${found.since}, from ${found.answered} of ${found.sources} sources`, ""];
  if (found.silent.length) lines.push(`No answer: ${found.silent.map((s) => `${s.name} (${s.why})`).join(", ")}`, "");
  for (const s of found.stories) {
    lines.push(`## ${s.items[0]?.title}`, s.sources === 1 ? "one source" : `${s.sources} sources`);
    for (const i of s.items.slice(0, 6)) lines.push(`- ${i.date.toISOString().slice(0, 16).replace("T", " ")} ${i.source}${i.first ? " (first hand)" : ""}: ${i.link}${i.note ? ` (${i.note})` : ""}`);
    lines.push("");
  }
  if (found.pages.length) lines.push(`Pages without a feed: ${found.pages.join(", ")}`);
  return lines.join("\n");
}

export const news: Command = {
  usage: "news [--days 2] [--top 15]",
  does: "what the sources of the brand report, one entry per story",
  async run(args) {
    const { values } = parseArgs({ args, options: { days: { type: "string" }, top: { type: "string" }, brand: { type: "string" } } });
    const root = brandRoot(values.brand), found = await collect(root, { days: Number(values.days ?? 2), top: Number(values.top ?? 15) });
    print(tell(basename(root), found));
    return found.answered ? 0 : 1;
  },
};

// A route can be read anywhere; in a brand repository it takes the colors of the brand.
const around = () => {
  try {
    return findBrand(process.cwd());
  } catch {
    return undefined;
  }
};

export const gpx: Command = {
  usage: "gpx <file> [--wind deg] [--out folder] [--frames n]",
  does: "length, ascent, climbs and overlays with a transparent ground",
  async run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { wind: { type: "string" }, out: { type: "string" }, frames: { type: "string" }, format: { type: "string" }, brand: { type: "string" } } });
    const [file] = positionals;
    if (!file) throw new UsageError("name a GPX file");
    const out = resolve(values.out ?? `out/${basename(file, extname(file))}`);
    const found = await draw(resolve(file), {
      out, root: values.brand ? brandRoot(values.brand) : around(), format: values.format,
      wind: values.wind === undefined ? undefined : Number(values.wind), frames: Number(values.frames ?? 0),
    });
    print(describe(found));
    print(`${found.files.length} pictures in ${out}`);
    return 0;
  },
};
