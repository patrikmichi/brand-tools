import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { vaultFiles } from "../check/vault.ts";
import { sampleBrand } from "../testing/fixture.ts";
import { moveNote, newNote, waiting } from "./notes.ts";

// Every link of every note, as a person would follow it.
function broken(root: string): string[] {
  const notes = vaultFiles(root).map((f) => f.path).filter((p) => p.endsWith(".md"));
  return notes.flatMap((note) => {
    const text = readFileSync(join(root, note), "utf8");
    const wiki = [...text.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1] as string).filter((target) => !notes.some((n) => `/${n}`.endsWith(`/${target}.md`)));
    const relative = [...text.matchAll(/\]\(([^)#\s]+)/g)].map((m) => m[1] as string).filter((target) => !existsSync(resolve(root, dirname(note), decodeURI(target))));
    return [...wiki, ...relative].map((target) => `${note}: ${target}`);
  });
}

test("a note goes from inbox to final and all links to it still work", () => {
  const root = sampleBrand();
  assert.deepEqual(broken(root), []);
  let file = "vault/00-inbox/door.md";
  for (const stage of ["01-raw-ideas", "02-developed-ideas", "03-drafts", "04-final-content"]) {
    const moved = moveNote(root, file, stage);
    file = moved.to;
    assert.deepEqual(broken(root), [], stage);
  }
  assert.equal(file, "vault/04-final-content/door.md");
  assert.match(readFileSync(join(root, "vault/01-raw-ideas/hinge.md"), "utf8"), /\[\[04-final-content\/door\]\]/);
  assert.match(readFileSync(join(root, file), "utf8"), /\(\.\.\/01-raw-ideas\/hinge\.md\)/);
});
test("a new note keeps the words as said and overwrites nothing", () => {
  const root = sampleBrand();
  const first = newNote(root, "Why do zippers split?"), second = newNote(root, "Why do zippers split?");
  assert.equal(first, "vault/00-inbox/why-do-zippers-split.md");
  assert.equal(second, "vault/00-inbox/why-do-zippers-split-2.md");
  assert.equal(readFileSync(join(root, first), "utf8"), "Why do zippers split?\n");
  assert.throws(() => moveNote(root, first, "nowhere"), /no stage/);
  assert.throws(() => moveNote(root, "brand.yaml", "drafts"), /not in a stage/);
  assert.ok(waiting(root).some((w) => w.file === first && w.stage === "00-inbox"));
});

test("a percent sign in a link does not leave a move half done", () => {
  const root = sampleBrand();
  writeFileSync(join(root, "vault", "00-inbox", "sale.md"), "[offer](100%.md) and [door](door%2Emd) and [door](door.md)\n");
  moveNote(root, "vault/00-inbox/door.md", "01-raw-ideas");
  const text = readFileSync(join(root, "vault", "00-inbox", "sale.md"), "utf8");
  assert.ok(text.includes("(100%.md)") && text.includes("[door](../01-raw-ideas/door.md)"), text);
});
