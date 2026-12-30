import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { inside } from "../brand/paths.ts";
import { listBrands } from "../brand/repo.ts";
import { buildPreview } from "../preview/build.ts";
import { brandRoot, print, type Command } from "./command.ts";

export const preview: Command = {
  usage: "preview [--out page.html] [--root folder]",
  does: "one page with the samples of a brand, or of all under --root",
  async run(args) {
    const { values } = parseArgs({ args, options: { out: { type: "string" }, root: { type: "string" }, brand: { type: "string" } } });
    const roots = values.root ? [...listBrands(resolve(values.root)).values()] : [brandRoot(values.brand)];
    const home = resolve(values.root ?? roots[0] ?? ".");
    print(await buildPreview(roots, values.out ? resolve(values.out) : inside(home, join("out", "preview.html"))));
    return 0;
  },
};
