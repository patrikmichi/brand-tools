import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { stringify } from "yaml";
import { inside, shown } from "../brand/paths.ts";
import { format } from "../brand/problem.ts";
import { loadContent } from "../brand/repo.ts";
import { brief as write } from "../text/brief.ts";
import { review } from "../text/draft.ts";
import { imported } from "../text/import.ts";
import { brandRoot, print, UsageError, warn, type Command } from "./command.ts";

export const brief: Command = {
  usage: "brief [--pillar x] [--format x] [--series x] [--topic x]",
  does: "everything needed to write, with an empty draft",
  run(args) {
    const { values } = parseArgs({ args, options: { pillar: { type: "string" }, format: { type: "string" }, series: { type: "string" }, topic: { type: "string" }, brand: { type: "string" } } });
    print(write(loadContent(brandRoot(values.brand)), values));
    return 0;
  },
};

export const draft: Command = {
  usage: "draft <draft.yaml | note.md> [--out draft.yaml]",
  does: "a draft against the rules; a finished note as a draft",
  run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { out: { type: "string" }, brand: { type: "string" } } });
    const [file] = positionals;
    if (!file) throw new UsageError("name a draft or a note");
    const root = brandRoot(values.brand), path = inside(root, resolve(file));
    if (path.endsWith(".md")) {
      const text = stringify(imported(readFileSync(path, "utf8").replace(/\r\n/g, "\n"), loadContent(root), shown(root, path)));
      if (!values.out) return print(text), 0;
      const out = inside(root, resolve(values.out));
      if (existsSync(out)) throw new UsageError(`${values.out} is there already`);
      writeFileSync(out, text);
      return print(out), 0;
    }
    const { review: found } = review(root, path);
    for (const problem of found.problems) warn(`problem: ${format(problem)}`);
    for (const note of found.notes) print(`note: ${format(note)}`);
    print((["topic", "hook", "cta", "format", "length"] as const).map((k) => `${k}: ${found.tags[k] ?? "-"}`).join(", "));
    print(found.problems.length ? `${found.problems.length} problems` : "no problems");
    return found.problems.length ? 1 : 0;
  },
};
