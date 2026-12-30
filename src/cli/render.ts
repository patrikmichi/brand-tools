import { join, resolve, dirname } from "node:path";
import { parseArgs } from "node:util";
import { inside } from "../brand/paths.ts";
import { FILES } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { renderPosts } from "../render/render.ts";
import { postsSchema } from "../schemas/samples.ts";
import { brandRoot, print, type Command } from "./command.ts";

export const render: Command = {
  usage: "render [posts.yaml] [--out folder] [--brand folder]",
  does: "pictures of the posts, visuals/samples.yaml without one",
  async run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { out: { type: "string" }, brand: { type: "string" } } });
    const root = brandRoot(values.brand), file = positionals[0] ? inside(root, resolve(positionals[0])) : join(root, FILES.samples);
    const list = loadYaml(root, file, postsSchema).data;
    for (const picture of await renderPosts(root, list, { out: resolve(values.out ?? join(root, "out")), base: dirname(file) })) print(picture.file);
    return 0;
  },
};
