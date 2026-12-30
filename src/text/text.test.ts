import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { stringify } from "yaml";
import { loadContent } from "../brand/repo.ts";
import { sampleBrand, temporary } from "../testing/fixture.ts";
import { brief } from "./brief.ts";
import { produce, review } from "./draft.ts";
import { imported } from "./import.ts";

const content = () => loadContent(sampleBrand());
const note = (format: string, body: string, more = "stage: draft") => `---\ntopic: lamps\ndimension: Repair\nformat: ${format}\n${more}\n---\n\n# Sample title\n\n${body}`;

test("a brief carries the rules, the strategy and a draft to fill", () => {
  const text = brief(content(), { pillar: "Repair", format: "reel", topic: "lamps" });
  for (const part of ["How Lantern Works writes", "# Strategy: Lantern Works", "script:", 'topic: "lamps"', "write in English"]) assert.ok(text.includes(part), part);
  assert.throws(() => brief(content(), { pillar: "Gardening" }), /no pillar/);
  assert.throws(() => brief(content(), { topic: "gardens" }), /no topic/);
});
test("a carousel note keeps every word, and its brief stays out", () => {
  const draft = imported(note("carousel", "## Editorial brief\nSituation: at work.\n\n## Text\n\n### Slide 1  \nFirst thought.\n\n### Slajd 2  \nSecond\n**thought**.\n\n### Slide 3  \nAnd you?\n\n### Caption\n\nText under the picture.\n\n## Sources\n- [[source]]\n"), content());
  assert.deepEqual(draft.slides?.map((s) => s.title ?? s.text), ["First thought.", "Second thought.", "And you?"]);
  assert.equal(draft.caption, "Text under the picture.");
  assert.deepEqual([draft.status, draft.approved_by, draft.topic], ["draft", null, "lamps"]);
  assert.ok(!JSON.stringify(draft).includes("at work"));
});
test("a reel note becomes lines without the farewell, and the approval comes along", () => {
  const body = "## Hook\n„Maybe not.“ Will you say it?\n\n## Rozvinutie\nFirst sentence. Second sentence.\n\n## Záver\nAnd you?\n\n## Signature ending\nBye.\n";
  const draft = imported(note("reel", body, "stage: final\napproved_at: 2027-01-01T10:00:00Z"), content());
  assert.deepEqual(draft.script?.map((l) => l.say), ["„Maybe not.“", "Will you say it?", "First sentence.", "Second sentence.", "And you?"]);
  assert.deepEqual([draft.status, draft.approved_by], ["approved", "Lantern Works"]);
  assert.throws(() => imported(note("reel", "## Hook\nOnly this.\n"), content()), /Rozvinutie/);
  assert.throws(() => imported(note("essay", ""), content()), /essay/);
});
test("a draft is reviewed with lines and tags, and becomes caption and pictures", async () => {
  const root = sampleBrand(), file = "vault/04-final-content/lamp.yaml", out = temporary("draft");
  assert.deepEqual(review(root, file).review, { problems: [], notes: [], tags: { topic: "lamps", hook: "story", cta: "comment", format: "carousel", length: 16 } });
  const made = await produce(root, file, out);
  assert.equal(made.pictures.length, 3);
  assert.match(readFileSync(join(out, "caption.txt"), "utf8"), /^The lamp works again/);
  writeFileSync(join(root, "vault", "03-drafts", "empty.yaml"), stringify({ title: "x", pillar: "Repair", format: "post", status: "draft", caption: "Too short." }));
  assert.ok(review(root, "vault/03-drafts/empty.yaml").review.problems.length > 0);
  await assert.rejects(produce(root, "vault/03-drafts/empty.yaml", join(out, "no")), /has problems/);
  assert.equal(existsSync(join(out, "no")), false);
});
