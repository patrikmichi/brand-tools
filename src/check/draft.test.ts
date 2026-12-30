import assert from "node:assert/strict";
import { test } from "node:test";
import type { Draft } from "../schemas/draft.ts";
import type { Writing } from "../schemas/writing.ts";
import { checkDraft, names, type Rules } from "./draft.ts";

const writing: Writing = {
  language: "sk", address: "ty", exclamations: 0, emoji: 0, sentence: 20,
  caption: { reel: [1, 80], carousel: [1, 120], post: [1, 120], story: [0, 30] },
  slides: [3, 8], slide_words: 25, hashtags: 3, openings_not: ["Priatelia"], endings_not: ["Dovidenia"], never: ["synerg*", "ASAP"],
};
const rules: Rules = { writing, pillars: ["Domov"], topics: ["glue"] };
const draft: Draft = { title: "Vzorka", pillar: "Domov", format: "post", status: "draft", caption: "Lepidlo drží, keď mu dáš čas.", slides: [{ template: "hook", title: "Lepidlo" }] };
const problems = (more: Partial<Draft>) => checkDraft({ ...draft, ...more }, rules).problems.map((p) => p.message);

test("words are found with their endings, and only as words", () => {
  assert.equal(names("naša synergia", "synerg*"), "synergia");
  assert.equal(names("an easap tree", "ASAP"), undefined);
  assert.equal(names("Vášeň", "vás"), undefined);
});
test("a clean draft has no problems", () => assert.deepEqual(problems({}), []));
test("an open place for the person stops approval, not the draft", () => {
  const caption = "Stalo sa to vtedy. [MENO: kedy]";
  assert.ok(checkDraft({ ...draft, caption }, rules).notes.some((n) => n.message.includes("[MENO:")));
  assert.ok(problems({ caption, status: "approved", approved_by: "Sam", topic: "glue", hook: "claim", cta: "none" }).some((p) => p.includes("[MENO:")));
});
test("an approval names who gave it, and a finished draft has its tags", () => {
  const found = problems({ status: "approved" });
  assert.ok(found.includes("approved, but approved_by names nobody"));
  assert.deepEqual(found.filter((p) => p.startsWith("a finished")), ["a finished draft needs its topic", "a finished draft needs its hook", "a finished draft needs its cta"]);
});
test("the form of address and the large words are checked", () => {
  assert.equal(problems({ caption: "Napíšte mi váš postup." }).length, 1);
  assert.equal(problems({ format: "reel", script: [{ say: "Jedna dva tri štyri päť šesť", big: "šesť" }] }).length, 1);
  assert.equal(problems({ format: "reel", script: [{ say: "Kto to platí?", big: "to" }] }).length, 1);
});
test("pillars, topics and openings", () => {
  assert.match(problems({ pillar: "Iné" })[0] ?? "", /no pillar/);
  assert.match(problems({ topic: "nails" })[0] ?? "", /no topic/);
  assert.match(problems({ caption: "Priatelia, dnes lepíme." })[0] ?? "", /never opens/);
});
