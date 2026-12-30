import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { faults } from "../../scripts/sync-video-skills.ts";
import { checkBrand } from "../check/index.ts";
import { change, sampleBrand } from "../testing/fixture.ts";
import { CLIENTS, hash, RECORD, sharedSkills, type Shared } from "./skills.ts";
import { update } from "./update.ts";

const cli = join(import.meta.dirname, "..", "cli", "main.ts");
const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");
const write = (root: string, path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const version = (number: string, files: Record<string, string>): Shared => ({ version: number, folder: "skills", files: new Map(Object.entries(files)) });
const NAMES = ["capture", "close-month", "develop", "gpx", "news", "plan-month", "review", "save", "send", "start", "update", "video", "visuals", "write"];

test("writes every shared skill for both clients, and the check agrees", () => {
  const root = sampleBrand();
  assert.ok(checkBrand(root).open.some((o) => o.includes("run brand update")));
  const { written, kept } = update(root), names = sharedSkills().files;
  assert.equal(written.length, names.size * 2);
  assert.deepEqual(kept, []);
  for (const client of CLIENTS) assert.deepEqual(readdirSync(join(root, client)).sort(), NAMES);
  for (const name of names.keys()) assert.equal(read(root, `${CLIENTS[0]}/${name}`), read(root, `${CLIENTS[1]}/${name}`));
  const { problems, open } = checkBrand(root);
  assert.deepEqual(problems, []);
  assert.ok(!open.some((o) => o.includes("skills")));
  assert.deepEqual(update(root).written, []);
});

test("changes an untouched skill, keeps a changed one and names it", () => {
  const root = sampleBrand(), [codex, claude] = CLIENTS;
  update(root, version("1.0.0", { "write/SKILL.md": "one\n", "send/SKILL.md": "one\n" }));
  write(root, `${claude}/write/SKILL.md`, "mine\n");
  const next = version("1.1.0", { "write/SKILL.md": "two\n", "send/SKILL.md": "two\n" });
  for (let run = 0; run < 2; run++) assert.deepEqual(update(root, next).kept, [`${claude}/write/SKILL.md`]);
  assert.equal(read(root, `${claude}/write/SKILL.md`), "mine\n");
  for (const path of [`${codex}/write/SKILL.md`, `${codex}/send/SKILL.md`, `${claude}/send/SKILL.md`]) assert.equal(read(root, path), "two\n");
  // Moved away, the file of the version comes back.
  rmSync(join(root, claude, "write", "SKILL.md"));
  assert.deepEqual(update(root, next).written, [`${claude}/write/SKILL.md`]);
});

test("the command names a changed file and the check calls it open", () => {
  const root = sampleBrand();
  update(root);
  change(root, ".agents/skills/write/SKILL.md", "# Write", "# Write as we do");
  const run = spawnSync(process.execPath, [cli, "update", root], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /left alone:\n {2}\.agents\/skills\/write\/SKILL\.md/);
  const { problems, open } = checkBrand(root);
  assert.deepEqual(problems, []);
  assert.ok(open.some((o) => o.startsWith(".agents/skills/write/SKILL.md: changed by hand")));
});

test("line endings of Windows are no change by hand", () => {
  const root = sampleBrand(), path = join(root, ".claude/skills/write/SKILL.md");
  update(root, version("1.0.0", { "write/SKILL.md": "one\nline\n" }));
  for (const file of [path, join(root, RECORD)]) writeFileSync(file, readFileSync(file, "utf8").replaceAll("\n", "\r\n"));
  assert.deepEqual(update(root, version("1.0.0", { "write/SKILL.md": "one\nline\n" })).written, []);
  assert.deepEqual(update(root, version("1.1.0", { "write/SKILL.md": "two\n" })).kept, []);
  assert.equal(readFileSync(path, "utf8"), "two\n");
});

test("never touches a skill of the brand, also one that has the name of a new shared one", () => {
  const root = sampleBrand();
  write(root, ".claude/skills/our-voice/SKILL.md", "ours\n");
  write(root, ".claude/skills/start/SKILL.md", "ours\n");
  write(root, ".claude/skills/write/notes.md", "ours\n");
  assert.deepEqual(update(root).kept, [".claude/skills/start/SKILL.md"]);
  for (const path of ["our-voice/SKILL.md", "start/SKILL.md", "write/notes.md"]) assert.equal(read(root, `.claude/skills/${path}`), "ours\n");
});

test("news and gpx come and go with the systems of the brand", () => {
  const root = sampleBrand();
  update(root);
  change(root, "brand.yaml", "systems: [news, gpx]", "systems: [gpx]");
  assert.match(checkBrand(root).problems.map((p) => p.message).join(), /\(news\): run brand update/);
  write(root, ".agents/skills/news/SKILL.md", "mine\n");
  assert.ok(checkBrand(root).open.some((o) => o.startsWith(".agents/skills/news/SKILL.md: changed by hand")));
  const { removed, kept } = update(root);
  assert.deepEqual(removed, [".claude/skills/news/SKILL.md"]);
  assert.deepEqual(kept, [".agents/skills/news/SKILL.md"]);
  assert.ok(!existsSync(join(root, ".claude/skills/news")));
  assert.deepEqual(update(root).kept, []);
});

test("an older computer does not take a brand back", () => {
  const root = sampleBrand(), files = { "write/SKILL.md": "new\n" };
  update(root, version("1.10.0", files));
  assert.throws(() => update(root, version("1.9.0", { "write/SKILL.md": "old\n" })), /uses version 1\.10\.0/);
  assert.equal(read(root, ".claude/skills/write/SKILL.md"), "new\n");
});

test("the record reaches no other file of the brand", () => {
  for (const path of ["brand.yaml", ".claude/skills/../../brand.yaml", ".claude/skills/../settings.json", ".claude/skills/write/../../settings.json", ".claude/skills/.. /settings.json", ".claude/settings.json"]) {
    const root = sampleBrand();
    write(root, ".claude/settings.json", "{}\n");
    // The hash fits, so only the path stands between the record and the file.
    write(root, RECORD, JSON.stringify({ version: "0.1.0", files: { [path]: hash(path === "brand.yaml" || path.endsWith("/brand.yaml") ? read(root, "brand.yaml") : "{}\n") } }));
    assert.throws(() => update(root), /cannot be read/, path);
    assert.ok(existsSync(join(root, ".claude/settings.json")) && existsSync(join(root, "brand.yaml")), path);
  }
});

test("nothing is written through a link", { skip: process.platform === "win32" }, () => {
  const outside = sampleBrand();
  for (const [link, target] of [[".claude/skills", outside], [".claude/skills", "design"], [".claude", "design"], [".claude/skills/write", "design"], [".claude/skills/write/references", "design"]] as const) {
    const root = sampleBrand(), before = readdirSync(join(root, "design"));
    mkdirSync(dirname(join(root, link)), { recursive: true });
    symlinkSync(target === outside ? outside : join(root, target), join(root, link));
    assert.throws(() => update(root), /is a link/, link);
    assert.ok(!existsSync(join(root, ".agents")), link);
    assert.deepEqual(readdirSync(join(root, "design")), before, link);
  }
});

test("a record that cannot be read is brought back, not deleted", () => {
  const root = sampleBrand();
  update(root);
  write(root, RECORD, `<<<<<<< HEAD\n${read(root, RECORD)}`);
  assert.throws(() => update(root), (error: Error) => /last saved version/.test(error.message) && !/delete/.test(error.message));
});

const shared = sharedSkills().files, pages = [...shared];

test("every skill has a name and a description both clients accept", () => {
  for (const [path, text] of pages.filter(([p]) => p.endsWith("SKILL.md"))) {
    const head = parse(text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "") as { name: string; description: string };
    assert.deepEqual(Object.keys(head), ["name", "description"], path);
    assert.equal(path, `${head.name}/SKILL.md`);
    assert.ok(head.description.length > 40 && head.description.length <= 150, `${path}: ${head.description.length}`);
  }
});

test("every link in a skill leads to a file of the skills", () => {
  for (const [path, text] of pages) for (const [, link] of text.replace(/^ *```[\s\S]*?^ *```/gm, "").matchAll(/\]\(([^)#\s]+)/g)) {
    // Links of examples in inline code are not links of the skill.
    if (/^[a-z]+:|^relative\//.test(link as string)) continue;
    assert.ok(shared.has(posix.join(posix.dirname(path), link as string)), `${path}: ${link}`);
  }
});

test("skills name only commands that exist, and nothing of where they were written", () => {
  const help = spawnSync(process.execPath, [cli, "help"], { encoding: "utf8" }).stdout, commands = new Set([...help.matchAll(/^ {2}(\S+)/gm)].map((m) => m[1]));
  for (const [path, text] of pages) {
    for (const [, name] of text.matchAll(/`brand ([a-z]+)/g)) assert.ok(commands.has(name), `${path}: brand ${name}`);
    assert.doesNotMatch(text, /agent-os|CLAUDE_PLUGIN_ROOT|monorepo|\/home\//i, path);
  }
});

test("no skill puts free text into a shell command between double quotes", () => {
  for (const [path, text] of pages) assert.doesNotMatch(text, /`(brand|git) [^`\n]*"</, path);
});

test("the way of a newsletter works with the commands it names", () => {
  const formats = shared.get("write/references/formats.md") ?? "", root = sampleBrand();
  for (const name of ["write", "review", "send", "visuals"]) assert.match(shared.get(`${name}/SKILL.md`) ?? "", /newsletter[\s\S]*formats\.md/i, name);
  const example = formats.match(/```markdown\n([\s\S]*?)```/)?.[1]?.replace(/^ {2}/gm, "") ?? "";
  write(root, "vault/04-final-content/issue.md", example.replace("one of strategy/strategy.md", "Repair").replace("one of strategy/topics.yaml", "lamps"));
  assert.deepEqual(checkBrand(root).problems, []);
  const run = spawnSync(process.execPath, [cli, "brief", "--pillar", "Repair", "--topic", "lamps"], { encoding: "utf8", cwd: root });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /How Lantern Works writes/);
});

test("a file name the record cannot hold is refused before anything is written", () => {
  const root = sampleBrand();
  assert.throws(() => update(root, version("1.0.0", { "write/SKILL.md": "one\n", "write/frame review.md": "one\n" })), /frame review\.md/);
  assert.equal(existsSync(join(root, CLIENTS[0])), false);
  assert.equal(existsSync(join(root, RECORD)), false);
  assert.match(faults(new Map([["davinci/references/frame review.md", "x"]])).join(), /frame review\.md/);
});
