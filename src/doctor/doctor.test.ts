import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { sampleBrand } from "../testing/fixture.ts";
import { doctor, node, video } from "./doctor.ts";

test("each missing thing says how to fix it", async () => {
  const root = sampleBrand();
  writeFileSync(join(root, "visuals", "templates", "templates.ts"), "export const draw = () => undefined;\n");
  const found = await doctor(root);
  for (const name of ["Node.js", "git", "Chrome", "Fonts"]) assert.equal(found.find((f) => f.name === name)?.state, "ok", name);
  assert.match(found.find((f) => f.name === "Own templates")?.detail ?? "", /visuals\/templates\/templates\.ts/);
  rmSync(join(root, "design", "fonts", "inter-400.woff2"));
  const fonts = (await doctor(root)).find((f) => f.name === "Fonts");
  assert.equal(fonts?.state, "missing");
  assert.ok(fonts?.fix);
});
test("an old Node.js and missing video programs are named", () => {
  assert.equal(node("22.1.0").state, "missing");
  assert.deepEqual(video("linux", {}).map((f) => f.name), ["DaVinci Resolve", "After Effects"]);
});
