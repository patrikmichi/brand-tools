import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { checkBrand } from "../check/index.ts";
import { buildPreview } from "../preview/build.ts";
import { renderPosts } from "../render/render.ts";
import { loadYaml } from "../brand/yaml.ts";
import { postsSchema } from "../schemas/samples.ts";
import { temporary } from "../testing/fixture.ts";
import { command } from "../mcp/app.ts";
import { PACKAGE, VERSION } from "../update/skills.ts";
import { update } from "../update/update.ts";
import { create } from "./new.ts";

const cli = join(import.meta.dirname, "..", "cli", "main.ts");
const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");
const make = (options: Partial<Parameters<typeof create>[0]> = {}) => create({ slug: "sample", folder: join(temporary("new"), "sample"), ...options }).folder;

test("a new brand is a repository on main without a commit or a remote", () => {
  const root = make({ name: 'The "First": one', languages: ["sk", "en"], timezone: "Europe/Bratislava" });
  const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
  assert.equal(git("symbolic-ref", "--short", "HEAD"), "main");
  assert.equal(git("remote"), "");
  assert.notEqual(spawnSync("git", ["-C", root, "rev-parse", "HEAD"]).status, 0);
  assert.ok(git("status", "--porcelain", "-uall").includes(".gitignore"));
  assert.match(read(root, "brand.yaml"), /^name: "The \\"First\\": one"$/m);
  assert.match(read(root, ".mcp.json"), new RegExp(`${PACKAGE}@${VERSION}`));
  assert.deepEqual(Object.keys((JSON.parse(read(root, ".mcp.json")) as { mcpServers: object }).mcpServers), ["brand", "views", "davinci_resolve", "aftereffects"]);
  assert.ok(existsSync(join(root, ".claude", "skills", "start", "SKILL.md")));
  assert.ok(!existsSync(join(root, "systems", "news.yaml")) && !existsSync(join(root, "systems", "gpx.yaml")));
  assert.deepEqual(update(root).written, []);
});

test("check of a new brand names only what a person has to fill in, the strategy first", () => {
  const { problems, open } = checkBrand(make({ systems: ["news", "gpx"] }));
  assert.deepEqual(problems.map((p) => p.file), ["strategy/strategy.md", "strategy/topics.yaml"]);
  const files = [...new Set(open.map((o) => o.split(":")[0]))];
  assert.deepEqual(files, ["brand.yaml", "strategy/strategy.md", "strategy/audience.md", "strategy/pillars.md", "strategy/publishing.yaml", "writing/writing.md", "writing/vocabulary.md", "writing/examples.md", "design/kit.yaml", "design/design.md", "systems/news.yaml"]);
});

test("the samples of a new brand are drawn, and its preview built", async () => {
  const root = make();
  const pictures = await renderPosts(root, loadYaml(root, "visuals/samples.yaml", postsSchema).data, { out: join(root, "out") });
  assert.deepEqual(pictures.map((p) => `${p.width}x${p.height}`), ["1080x1350", "1080x1920"]);
  await buildPreview([root], join(root, "out", "preview.html"));
  assert.ok(!/>(null|undefined)</.test(read(root, "out/preview.html").replace(/<script[\s\S]*<\/script>/, "")));
});

test("brand new takes its values as options and refuses a folder that is not empty", () => {
  const home = temporary("new"), run = (...args: string[]) => spawnSync(process.execPath, [cli, "new", ...args], { cwd: home, encoding: "utf8" });
  assert.equal(run("sample", "--name", "Sample", "--languages", "sk, en", "--timezone", "UTC", "--systems", "gpx").status, 0);
  assert.match(read(home, "sample/brand.yaml"), /languages: \[sk, en\][\s\S]*timezone: UTC[\s\S]*systems: \[gpx\]/);
  assert.ok(existsSync(join(home, "sample", "systems", "gpx.yaml")));
  mkdirSync(join(home, "taken"));
  writeFileSync(join(home, "taken", "kept"), "x");
  assert.match(run("taken").stderr, /not an empty folder/);
  assert.ok(!existsSync(join(home, "taken", "brand.yaml")));
  for (const args of [["Bad Slug"], ["ok", "--timezone", "Nowhere"], ["ok", "--languages", "slovak"], ["ok", "--systems", "other"]]) assert.equal(run(...args).status, 1, args.join(" "));
  assert.ok(!existsSync(join(home, "ok")));
  assert.equal(run().status, 2);
});

test("an update moves the pinned version and keeps what a person wrote beside it", () => {
  const root = make(), file = join(root, ".mcp.json");
  writeFileSync(file, read(root, ".mcp.json").replaceAll(`${PACKAGE}@${VERSION}`, `${PACKAGE}@0.0.1`).replace('"mcpServers": {', '"mcpServers": {\n    "mine": { "command": "mine" },'));
  assert.deepEqual(update(root).written, [".mcp.json"]);
  assert.ok(read(root, ".mcp.json").includes(`${PACKAGE}@${VERSION}`) && read(root, ".mcp.json").includes('"mine"'));
});

test("a video program is started only where it is, and never outside a Mac", () => {
  const none = () => [] as string[];
  for (const app of ["davinci_resolve", "aftereffects"] as const) {
    assert.equal(command(app, "win32"), undefined);
    assert.equal(command(app, "darwin", none, () => false), undefined);
  }
  assert.match(command("davinci_resolve", "darwin", none, () => true)?.[0] ?? "", /ResolveMCP$/);
  assert.deepEqual(command("aftereffects", "darwin", () => ["Adobe After Effects 2027"]), ["npx", "-y", "@patrikmichi/aftereffects-mcp"]);
});

test("without the program its server answers with no tools and ends with the client", async () => {
  const child = spawn(process.execPath, [cli, "mcp", "--app", "davinci_resolve"], { stdio: ["pipe", "pipe", "inherit"] });
  let out = "";
  const answered = new Promise<void>((done) => child.stdout.on("data", (chunk: Buffer) => { out += chunk; if (out.includes('"id":1')) done(); }));
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } })}\n`);
  await answered;
  assert.ok(!out.includes('"tools"'), out);
  child.stdin.end();
  assert.equal(await new Promise((done) => child.once("exit", done)), 0);
});
