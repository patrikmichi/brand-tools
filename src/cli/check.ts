import { parseArgs } from "node:util";
import { format } from "../brand/problem.ts";
import { checkBrand } from "../check/index.ts";
import { brandRoot, print, warn, type Command } from "./command.ts";

export const check: Command = {
  usage: "check [folder]",
  does: "formats of all files, text rules, colors and contrast",
  run(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    const { problems, open } = checkBrand(brandRoot(positionals[0]));
    for (const problem of problems) warn(format(problem));
    if (open.length) print(`Undecided:\n${open.map((o) => `  ${o}`).join("\n")}`);
    print(problems.length ? `${problems.length} problems` : "no problems");
    return problems.length ? 1 : 0;
  },
};
