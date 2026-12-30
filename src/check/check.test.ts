import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { change, FIXTURES, sampleBrand, temporary } from "../testing/fixture.ts";
import { contrast, hex } from "./color.ts";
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
  rmSync(join(root, "strategy", "topics.yaml"));
  symlinkSync(join(outside, "strategy", "topics.yaml"), join(root, "strategy", "topics.yaml"));
  assert.ok(checkBrand(root).problems.some((p) => p.message.includes("leads outside")));
});

const list = "- name: List\n  format: post\n  slides:\n    - { template: checklist, title: All }\n";

test("templates.yaml counts only while the brand has template code", () => {
  const root = sampleBrand();
  writeFileSync(join(root, "visuals", "samples.yaml"), list);
  writeFileSync(join(root, "visuals", "templates", "templates.yaml"), "takes: [checklist]\n");
  assert.match(checkBrand(root).problems.map((p) => p.message).join(), /items/);
});

test("a broken templates.yaml is named once and hides nothing else", () => {
  const root = sampleBrand(), folder = join(root, "visuals", "templates");
  writeFileSync(join(folder, "templates.ts"), "export const draw = () => undefined;\n");
  writeFileSync(join(folder, "templates.yaml"), "takes: checklist\n");
  writeFileSync(join(root, "visuals", "samples.yaml"), list.replace("format: post", "format: poster"));
  change(root, "visuals/video/samples.yaml", "key: plug", "key: fuse");
  writeFileSync(join(root, "vault", "04-final-content", "bare.yaml"), "title: Bare\npillar: Repair\nformat: post\nstatus: draft\ncaption: Short\n");
  const { problems, open } = checkBrand(root);
  assert.equal(problems.filter((p) => p.file === "visuals/templates/templates.yaml").length, 1);
  assert.ok(problems.some((p) => p.file === "visuals/samples.yaml" && p.message.includes("poster")));
  assert.ok(problems.some((p) => p.file === "visuals/video/samples.yaml"));
  assert.ok(problems.some((p) => p.file === "vault/04-final-content/bare.yaml"));
  assert.ok(!open.some((o) => o.includes("templates.yaml")));
});

test("a translucent text is measured over its ground, a translucent ground is not measured", () => {
  assert.equal(contrast("#00000000", "#FFFFFF"), 1);
  assert.ok(contrast("#00000080", "#FFFFFF") < contrast("#000000", "#FFFFFF") / 4);
  const box = sampleBrand();
  change(box, "design/kit.yaml", 'background: "#14201D" }\nmotion', 'background: "rgba(255,255,255,0.12)" }\nmotion');
  const found = checkBrand(box);
  assert.deepEqual(found.problems, []);
  assert.ok(found.open.some((o) => o.includes("captions.background") && o.includes("lies behind")));
  const faint = sampleBrand();
  change(faint, "design/kit.yaml", 'text: "#1C1B1A"', 'text: "#1C1B1A20"');
  assert.match(checkBrand(faint).problems.map((p) => p.message).join(), /text on background has a contrast of 1\./);
});

test("saturation and lightness beyond their range are held to it, as a browser does", () => {
  assert.equal(hex("hsl(0 200% 25%)"), hex("hsl(0 100% 25%)"));
  assert.equal(hex("hsl(0 200% 75%)"), "#FF8080");
  assert.equal(hex("hsl(0 100% 125%)"), "#FFFFFF");
});
