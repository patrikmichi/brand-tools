import assert from "node:assert/strict";
import { test } from "node:test";
import { unwanted } from "./check-pack.ts";

test("names fonts, pictures, tests, fixtures and files outside the folders of the package", () => {
  const good = ["package.json", "README.md", "LICENSE", "dist/cli/main.js", "dist/render/post.css", "docs/releasing.md", "skills/start/SKILL.md", "template/_mcp.json"];
  const bad = ["dist/a.woff2", "template/design/logos/mark.svg", "docs/shot.PNG", "dist/check/check.test.js", "dist/testing/fixture.js", "fixtures/sample/brand.yaml", "src/cli/main.ts", "notes.txt"];
  assert.deepEqual(unwanted([...good, ...bad]), bad);
});
