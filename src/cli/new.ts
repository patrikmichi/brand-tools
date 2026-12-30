import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { create } from "../new/new.ts";
import { print, UsageError, type Command } from "./command.ts";

const list = (value: string | undefined) => value?.split(",").map((v) => v.trim()).filter(Boolean);

export const newBrand: Command = {
  usage: "new <slug> [--name x] [--languages sk,en]",
  does: "a new brand repository; also --timezone, --systems news,gpx, --out folder",
  run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { name: { type: "string" }, languages: { type: "string" }, timezone: { type: "string" }, systems: { type: "string" }, out: { type: "string" } } });
    const [slug] = positionals;
    if (!slug || positionals.length > 1) throw new UsageError("name one brand by its slug, such as my-brand");
    const { folder, files } = create({ slug, folder: resolve(values.out ?? slug), name: values.name, languages: list(values.languages), timezone: values.timezone, systems: list(values.systems) });
    print(`${folder}: ${files.length} files. Fill in what brand check lists, then make the first commit.`);
    return 0;
  },
};
