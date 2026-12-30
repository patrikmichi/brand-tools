import { parseArgs } from "node:util";
import { INSTALL } from "../update/skills.ts";
import { update as bring } from "../update/update.ts";
import { brandRoot, print, type Command } from "./command.ts";

export const update: Command = {
  usage: "update [folder]",
  does: "shared skills of this version; a file changed by hand stays",
  run(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    const { version, folder, written, removed, kept } = bring(brandRoot(positionals[0]));
    print(`shared skills of version ${version}: ${written.length} files written, ${removed.length} removed`);
    if (kept.length) print(`Changed by hand and left alone:\n${kept.map((f) => `  ${f}`).join("\n")}\nThe files of this version are in ${folder}. To take one, move yours away and run brand update again.`);
    print(`For a newer version: ${INSTALL}, then brand update again`);
    return 0;
  },
};
