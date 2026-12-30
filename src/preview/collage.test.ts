import assert from "node:assert/strict";
import { test } from "node:test";
import { weak } from "../check/words.ts";
import { broken, outline, place } from "./collage.ts";

// Letters of one width; tall ones reach 14, low ones 10, and the letters with a tail 4 below the line.
const up = (word: string, wide = 12) => outline(word, "up", (i) => i * wide, (l) => (/[bdfhklt0-9A-ZÁÚ]/.test(l) ? 14 : l === "i" ? 13 : l === "ú" ? 14 : 10), 10);
const down = (word: string, wide = 12) => outline(word, "down", (i) => i * wide, (l) => (/[gjpqy]/.test(l) ? 4 : 0), 0);
const width = (text: string) => text.length * 0.5;
const caption = { min: 4.9, max: 6.6, lines: 2 } as const, title = { min: 8, max: 13, lines: 1, split: true } as const;

test("puts one line over the low letters, beside the tall ones", () => {
  const found = place("on the", up("call"), width, caption);
  assert.equal(found?.level, 10);
  assert.deepEqual(found?.lines, [{ text: "on the", x: 0 }]);
});
test("goes to the end when only the end is low", () => {
  const found = place("It took", up("2 days", 14), width, title);
  assert.equal(found?.split, false);
  assert.equal(found?.lines[0]?.x, 42);
});
test("parts around a tall letter", () => {
  const found = place("Oprava je", up("roky", 18), width, title);
  assert.equal(found?.split, true);
  assert.deepEqual(found?.lines.map((l) => l.text), ["Oprava", "je"]);
  assert.ok(Math.abs((found?.lines[1]?.x ?? 0) - (36 + 18 * 0.6)) < 0.01);
});
test("breaks a long text and stays within the word", () => {
  const found = place("first the measuring, then", up("NOTES", 11), width, caption);
  assert.equal(found?.lines.length, 2);
  for (const l of found?.lines ?? []) assert.ok(l.x + width(l.text) * (found?.size ?? 0) <= 55);
});
test("stands beside a tail under the word", () => {
  const found = place("and more", down("zapis", 14), width, caption);
  assert.equal(found?.level, 0);
  assert.equal(found?.lines[0]?.x, 0);
});
test("gives up when nothing fits at a size that can be read", () => {
  assert.equal(place("a sentence that is far too long for this word", up("no"), width, caption), null);
});
test("prefers two lines beside a dot and an accent over one line above them", () => {
  const steps = [[29.7, 18.4], [9.4, 25.9], [19.8, 18.4], [19.4, 27.4], [10.5, 22]].reduce<{ from: number; to: number; height: number }[]>((list, [wide = 0, height = 0]) => {
    const from = list.at(-1)?.to ?? 0;
    return [...list, { from, to: from + wide, height }];
  }, []);
  const found = place("vždy si nechaj rezervu", steps, (t) => t.length * 0.462, caption);
  assert.deepEqual(found?.lines.map((l) => l.text), ["vždy si", "nechaj rezervu"]);
  assert.equal(found?.level, 18.4);
});
test("breaks lines where the meaning does", () => {
  const lines = (text: string) => broken(text.split(" "), width);
  assert.deepEqual(lines("najprv zmeraj dosku, potom rež"), ["najprv zmeraj dosku,", "potom rež"]);
  assert.deepEqual(lines("sand it before you paint"), ["sand it", "before you paint"]);
  assert.deepEqual(lines("lepidlo v tube"), ["lepidlo", "v tube"]);
  assert.equal(lines("in the"), null);
});
test("knows the words that cannot be the large one", () => {
  assert.equal(["the", "is", "pre"].every(weak), true);
  assert.equal(["call", "zápis", "5"].some(weak), false);
});
