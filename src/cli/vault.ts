import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { inside } from "../brand/paths.ts";
import { moveNote, newNote, waiting } from "../vault/notes.ts";
import { brandRoot, print, UsageError, type Command } from "./command.ts";

export const vault: Command = {
  usage: "vault new <text> | move <file> <stage> | list",
  does: "notes of vault/: add, move with links kept, what waits",
  run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { title: { type: "string" }, stage: { type: "string" }, brand: { type: "string" } } });
    const [action, first, second] = positionals, root = brandRoot(values.brand);
    if (action === "new" && first) print(newNote(root, first, values));
    else if (action === "move" && first && second) {
      const moved = moveNote(root, inside(root, resolve(first)), second);
      print([moved.to, ...moved.changed.map((f) => `links corrected in ${f}`)].join("\n"));
    } else if (action === "list") for (const w of waiting(root)) print(`${w.stage}  ${w.file}  ${w.title}${w.open.length ? `  open: ${w.open.join(" ")}` : ""}`);
    else throw new UsageError("say new, move or list");
    return 0;
  },
};
