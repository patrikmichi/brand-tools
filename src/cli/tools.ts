import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { parseYaml } from "../brand/yaml.ts";
import { findBrand } from "../brand/repo.ts";
import { doctor as examine } from "../doctor/doctor.ts";
import { APPS, serveApp } from "../mcp/app.ts";
import { serve } from "../mcp/server.ts";
import { locator } from "../upload/locate.ts";
import { planSchema } from "../upload/plan.ts";
import { upload as send } from "../upload/upload.ts";
import { brandRoot, print, UsageError, warn, type Command } from "./command.ts";

export const mcp: Command = {
  usage: "mcp [--root folder | --app name]",
  does: "the same functions as MCP tools over stdio",
  async run(args) {
    const { values } = parseArgs({ args, options: { root: { type: "string" }, brand: { type: "string" }, app: { type: "string" } } });
    if (values.app !== undefined) {
      const app = APPS.find((a) => a === values.app);
      if (!app) throw new UsageError(`the apps are ${APPS.join(", ")}`);
      return serveApp(app);
    }
    const server = serve(values.root ? { root: resolve(values.root) } : { brand: brandRoot(values.brand) });
    // The command lasts as long as the client keeps its end open.
    await new Promise<void>((done) => process.stdin.once("end", done));
    await server.close();
    return 0;
  },
};

export const upload: Command = {
  usage: "upload <plan.json>",
  does: "sends files to the addresses of a plan, and goes on after a stop",
  async run(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { brand: { type: "string" } } });
    const [name] = positionals;
    if (!name) throw new UsageError("name the plan");
    const file = resolve(name), plan = parseYaml(readFileSync(file, "utf8"), planSchema, name).data;
    const sent = await send(plan, `${file}.state.json`, locator(file, values.brand ? brandRoot(values.brand) : undefined), ({ path, sent, size }) => warn(`${path}  ${Math.floor((sent / size) * 100)}% of ${(size / 1e6).toFixed(1)} MB`));
    print(JSON.stringify(sent, null, 2));
    return 0;
  },
};

export const doctor: Command = {
  usage: "doctor [folder]",
  does: "what this computer needs, each with how to fix it",
  async run(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    let root: string | undefined;
    try {
      root = findBrand(positionals[0] ?? process.cwd());
    } catch {
      root = undefined;
    }
    const found = await examine(root);
    for (const f of found) print(`${f.state.padEnd(8)} ${f.name}: ${f.detail}${f.fix ? `\n         fix: ${f.fix}` : ""}`);
    return found.some((f) => f.state === "missing") ? 1 : 0;
  },
};
