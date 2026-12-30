import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { change, FIXTURES, sampleBrand, temporary } from "../testing/fixture.ts";
import { checkBrand } from "./index.ts";

interface Broken { name: string; file: string; find: string; replace: string; line: number; message: string }
const cli = join(import.meta.dirname, "..", "cli", "main.ts");

test("the sample brand has no problems", () => {
  const { problems, open } = checkBrand(sampleBrand());
  assert.deepEqual(problems, []);
  assert.ok(open.includes("design/kit.yaml: imagery"));
  assert.match(execFileSync(process.execPath, [cli, "check", sampleBrand()], { encoding: "utf8" }), /no problems/);
});

for (const broken of parse(readFileSync(join(FIXTURES, "broken", "broken.yaml"), "utf8")) as Broken[]) {
  test(`names the file and line: ${broken.name}`, () => {
    const root = sampleBrand();
    change(root, broken.file, broken.find, broken.replace);
    const run = spawnSync(process.execPath, [cli, "check", root], { encoding: "utf8" });
    assert.equal(run.status, 1);
    const found = run.stderr.split("\n").find((l) => l.startsWith(`${broken.file}:${broken.line} `));
    assert.ok(found?.includes(broken.message), run.stderr);
  });
}

test("a file that is a link out of the brand is not read", { skip: process.platform === "win32" }, () => {
  const root = sampleBrand(), outside = sampleBrand(join(temporary(), "other"));
  change(root, "brand.yaml", "format: 1", "format: 1");
  execFileSync(process.execPath, ["-e", "require('node:fs').rmSync(process.argv[1])", join(root, "strategy", "topics.yaml")]);
  symlinkSync(join(outside, "strategy", "topics.yaml"), join(root, "strategy", "topics.yaml"));
  assert.ok(checkBrand(root).problems.some((p) => p.message.includes("leads outside")));
});
