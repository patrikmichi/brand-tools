import { join, resolve, dirname } from "node:path";
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { inside, shown } from "../brand/paths.ts";
import { FILES } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { renderPosts } from "../render/render.ts";
import { produce } from "../text/draft.ts";
import { postsSchema } from "../schemas/samples.ts";
import { brandRoot, print, type Command } from "./command.ts";

export const render: Command = {
  usage: "render [posts.yaml | draft.yaml] [--out folder]",
  does: "pictures of posts or of a draft; the samples without a file",
  async run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { out: { type: "string" }, brand: { type: "string" } } });
    const root = brandRoot(values.brand), file = positionals[0] ? inside(root, resolve(positionals[0])) : join(root, FILES.samples);
    // A draft is one post with its caption, a list is posts.
    if (!Array.isArray(parse(readFileSync(file, "utf8")))) {
      const made = await produce(root, shown(root, file), resolve(values.out ?? join(root, "out")));
      for (const path of [...made.files, ...made.pictures.map((p) => p.file)]) print(path);
      return 0;
    }
    const list = loadYaml(root, file, postsSchema).data;
    for (const picture of await renderPosts(root, list, { out: resolve(values.out ?? join(root, "out")), base: dirname(file) })) print(picture.file);
    return 0;
  },
};
