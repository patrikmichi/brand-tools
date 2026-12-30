import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { checkBrand } from "../check/index.ts";
import { buildPreview } from "../preview/build.ts";
import { renderPosts } from "../render/render.ts";
import { loadYaml } from "../brand/yaml.ts";
import { postsSchema } from "../schemas/samples.ts";
import { change, temporary } from "../testing/fixture.ts";
import { loadBrand } from "../brand/repo.ts";
import { command, serveApp } from "../mcp/app.ts";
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

const hello = `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } })}\n`;

// What a client gets back to its first message, with `found` as the program of a video server.
async function greet(found: string[] | null, after = 0) {
  const input = new PassThrough(), output = new PassThrough();
  let out = "";
  const answered = new Promise<void>((done) => output.on("data", (chunk: Buffer) => { out += chunk; if (out.includes("\n")) done(); }));
  const ended = serveApp("aftereffects", found, input, output);
  setTimeout(() => input.write(hello), after);
  await answered;
  input.end();
  return { code: await ended, answer: JSON.parse(out) as { id: number; result: { capabilities: object; instructions?: string; serverInfo: { name: string } } } };
}

test("without the program its server answers with no tools and ends with the client", { timeout: 10_000 }, async () => {
  const { code, answer } = await greet(null);
  assert.equal(code, 0);
  assert.deepEqual(answer.result.capabilities, {});
  assert.match(answer.result.instructions ?? "", /not set up/);
});

test("a program that cannot be installed or started leaves a server with no tools", { timeout: 20_000 }, async () => {
  const gone = [process.execPath, "-e", "process.stdin.once('data', () => { process.stderr.write('npm error code E404'); process.exit(1); })"];
  for (const found of [gone, [join(temporary("app"), "ResolveMCP")]]) {
    const { code, answer } = await greet(found);
    assert.equal(code, 0);
    assert.deepEqual(answer.result.capabilities, {});
    assert.match(answer.result.instructions ?? "", /could not be started/);
  }
});

// A client may send its first message only after the program has turned out not to be there.
test("a missing program leaves a server that still hears a later client", { timeout: 10_000 }, async () => {
  const { code, answer } = await greet([join(temporary("app"), "ResolveMCP")], 1000);
  assert.equal(code, 0);
  assert.match(answer.result.instructions ?? "", /could not be started/);
});

test("a program that starts is what the client talks to", { timeout: 20_000 }, async () => {
  const real = `process.stdin.once("data", () => console.log(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { capabilities: { tools: {} }, serverInfo: { name: "real" } } }))); process.stdin.on("end", () => process.exit(0));`;
  const { code, answer } = await greet([process.execPath, "-e", real]);
  assert.equal(code, 0);
  assert.equal(answer.result.serverInfo.name, "real");
});

test("a slug that reads as a number, a truth or nothing stays text", () => {
  for (const slug of ["123", "false", "null", "true"]) {
    const root = create({ slug, folder: join(temporary("new"), slug) }).folder;
    assert.equal(loadBrand(root).data.slug, slug);
    assert.ok(!checkBrand(root).problems.some((p) => p.file === "brand.yaml"), slug);
  }
});

test("both clients start the servers with node, which needs no shell on any system", () => {
  const root = make(), pinned = `${PACKAGE}@${VERSION}`;
  const { mcpServers } = JSON.parse(read(root, ".mcp.json")) as { mcpServers: Record<string, { command?: string; args?: string[] }> };
  for (const name of ["brand", "davinci_resolve", "aftereffects"]) {
    assert.equal(mcpServers[name]?.command, "node", name);
    assert.deepEqual([mcpServers[name]?.args?.[0], mcpServers[name]?.args?.[2]], ["-e", pinned]);
    const codex = read(root, ".codex/config.toml").split(`[mcp_servers.${name}]\n`)[1] ?? "";
    assert.deepEqual(JSON.parse(codex.match(/^command = ".*"\nargs = (\[.*\])$/m)?.[1] ?? "null"), mcpServers[name]?.args, name);
  }
});

// Both clients start a server in the folder they were opened in, which may be one inside the brand.
test("the settings find the launcher from any folder of the brand, and it hands its arguments to npx", { skip: process.platform === "win32" }, () => {
  const root = make(), bin = temporary("bin");
  writeFileSync(join(bin, "npx"), '#!/bin/sh\npwd -P\necho "$@"\nexit 3\n', { mode: 0o755 });
  const { args = [] } = (JSON.parse(read(root, ".mcp.json")) as { mcpServers: Record<string, { args?: string[] }> }).mcpServers.aftereffects ?? {};
  for (const folder of [".", "strategy", "vault/00-inbox"].filter((f) => existsSync(join(root, f)))) {
    const run = spawnSync(process.execPath, args, { cwd: join(root, folder), env: { PATH: `${bin}:/usr/bin:/bin` }, encoding: "utf8", timeout: 10_000 });
    assert.equal(run.stdout, `${realpathSync(root)}\n-y ${PACKAGE}@${VERSION} mcp --app aftereffects\n`, `${folder}: ${run.stderr}`);
    assert.equal(run.status, 3);
  }
});

test("a link in place of MCP settings stops an update before any file changes", { skip: process.platform === "win32" }, () => {
  const root = make(), config = join(root, ".codex", "config.toml"), old = (path: string) => read(root, path).replaceAll(`${PACKAGE}@${VERSION}`, `${PACKAGE}@0.0.1`);
  writeFileSync(join(root, ".mcp.json"), old(".mcp.json"));
  writeFileSync(join(root, "kept.toml"), old(".codex/config.toml"));
  rmSync(config);
  symlinkSync(join(root, "kept.toml"), config);
  rmSync(join(root, ".claude", "skills", "save", "SKILL.md"));
  assert.throws(() => update(root), /is a link/);
  assert.match(read(root, ".mcp.json"), /@0\.0\.1/);
  assert.ok(!existsSync(join(root, ".claude", "skills", "save", "SKILL.md")));
});

test("event days are a plan too", () => {
  const root = make(), planned = () => checkBrand(root).open.some((o) => o.startsWith("strategy/publishing.yaml"));
  assert.ok(planned());
  change(root, "strategy/publishing.yaml", "week: []", "week: []\nevent_days: [{ when: the day before, pillar: rotate, format: post }]");
  assert.ok(!planned());
});

test("output that nobody reads any more ends quietly", { timeout: 20_000 }, async () => {
  const child = spawn(process.execPath, [cli, "check", make()], { stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.destroy();
  let errors = "";
  child.stderr.on("data", (chunk: Buffer) => { errors += chunk; });
  assert.equal(await new Promise((done) => child.once("close", done)), 1);
  assert.ok(!/EPIPE|\n\s+at /.test(errors), errors);
});

test("a Chrome that cannot start is said in one sentence", { timeout: 60_000 }, () => {
  const run = spawnSync(process.execPath, [cli, "render", "--brand", make()], { encoding: "utf8", env: { ...process.env, CHROME: process.execPath } });
  assert.equal(run.status, 1);
  const said = run.stderr.trim().split("\n").filter((line) => !line.includes("ExperimentalWarning"));
  assert.equal(said.length, 1, run.stderr);
  assert.match(said[0] ?? "", /^Chrome did not start \(.+\): install Google Chrome again, or set CHROME to another Chrome or Chromium\. It said: .*bad option/);
});
