import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { temporary } from "../src/testing/fixture.ts";
import { CHANGES, collect, convert, faults } from "./sync-video-skills.ts";

const ROOT = "${CLAUDE_PLUGIN_ROOT}/skills";

test("takes the header off and points paths at the copied files", () => {
  const text = `---\r\nname: edit\r\n---\r\n\r\n# Edit\r\n\r\nAsk the owner. Read \`${ROOT}/davinci/references/a/index.md\`, \`${ROOT}/davinci/playbooks/color.md\` or \`${ROOT}/aftereffects/SKILL.md\`.\r\n`;
  assert.equal(convert("davinci/playbooks/edit.md", text), "# Edit\n\nAsk the person. Read `../references/a/index.md`, `./color.md` or `../../aftereffects/guide.md`.\n");
});

test("stops when a passage to replace is gone", () => {
  assert.throws(() => convert("davinci/playbooks/edit.md", "new text", [["old text", ""]]), /no longer says "old text"/);
});

test("names forbidden words and links that lead nowhere", () => {
  const files = new Map([["davinci/guide.md", "Agent-OS, `./gone.md`, [x](there.md), Lantern"], ["davinci/there.md", `\`${ROOT}/content/x.md\``]]);
  assert.deepEqual(faults(files, ["lantern"]), [
    'davinci/guide.md: forbidden "agent-os"', 'davinci/guide.md: forbidden "lantern"', "davinci/guide.md: ./gone.md is not there", 'davinci/there.md: forbidden "CLAUDE_PLUGIN_ROOT"',
  ]);
});

test("a forbidden word in a file name is named", () => {
  assert.deepEqual(faults(new Map([["davinci/playbooks/lantern-look.md", "text"]]), ["Lantern"]), ['davinci/playbooks/lantern-look.md: forbidden "Lantern" in its name']);
});

test("the command runs on every Node.js 24", () => {
  const script = join(import.meta.dirname, "sync-video-skills.ts"), run = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /usage/);
  // import.meta.main came with 24.2; before that it is undefined and the command would do nothing.
  assert.doesNotMatch(readFileSync(script, "utf8"), /import\.meta\.main/);
});

test("a source without the passages of every change is refused", () => {
  const source = temporary("source");
  for (const [path, changes] of Object.entries(CHANGES)) {
    mkdirSync(dirname(join(source, path)), { recursive: true });
    writeFileSync(join(source, path), changes.map(([find]) => find).join("\n\n"));
  }
  assert.ok(collect(source).has("davinci/guide.md"));
  writeFileSync(join(source, "davinci/playbooks/color.md"), "rewritten");
  assert.throws(() => collect(source), /color\.md no longer says/);
});
