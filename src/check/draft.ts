// Holds a draft against the rules of its brand. Problems stop it; notes are for the person who reads it.
import type { Draft } from "../schemas/draft.ts";
import type { Writing } from "../schemas/writing.ts";
import { weak } from "./words.ts";

export interface Rules { writing: Writing; pillars: string[]; topics: string[] }
export interface Issue { path: (string | number)[]; message: string }
export interface Report { problems: Issue[]; notes: Issue[] }

export const countWords = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
const unmarked = (text: string) => text.replace(/~(?:\w+: )?([^~]+)~/g, "$1").replaceAll("*", "");
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const names = (text: string, entry: string) => {
  const open = entry.endsWith("*"), found = text.match(new RegExp(`(?<![\\p{L}\\p{N}])${escape(open ? entry.slice(0, -1) : entry)}${open ? "[\\p{L}]*" : "(?![\\p{L}\\p{N}])"}`, "iu"));
  return found?.[0];
};
// Only words that cannot mean anything else: "ti" is also "those".
const address = { ty: ["vy", "vás", "vám", "vami", "váš", "vaš*"], vy: ["ty", "teba", "tebe", "tebou", "tvoj*", "tvoja", "tvoje"], none: [] as string[] };
const silent = new Set(["template", "tone", "series", "photo", "focus", "gpx", "number"]);
export const texts = (value: unknown): string[] => typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(texts)
  : value && typeof value === "object" ? Object.entries(value).filter(([k]) => !silent.has(k)).flatMap(([, v]) => texts(v)) : [];

export const isFinished = (draft: Draft) => draft.status === "approved";
export const missingTags = (tags: { topic?: string | undefined; hook?: string | undefined; cta?: string | undefined }) => (["topic", "hook", "cta"] as const).filter((t) => !tags[t]);

export function checkDraft(draft: Draft, rules: Rules, finished = isFinished(draft)): Report {
  const w = rules.writing, problems: Issue[] = [], notes: Issue[] = [];
  const slides = draft.slides ?? [], script = draft.script ?? [], caption = draft.caption;
  const problem = (path: Issue["path"], message: string) => problems.push({ path, message });
  const note = (path: Issue["path"], message: string) => notes.push({ path, message });
  const all: { path: Issue["path"]; where: string; text: string }[] = [
    { path: ["caption"], where: "caption", text: caption },
    ...slides.flatMap((s, i) => texts(s).map((t) => ({ path: ["slides", i], where: `slide ${i + 1}`, text: unmarked(t) }))),
    ...script.map((l, i) => ({ path: ["script", i], where: `line ${i + 1}`, text: l.say })),
    ...texts(draft.cover ?? {}).map((t) => ({ path: ["cover"], where: "cover", text: unmarked(t) })),
  ];

  if (!rules.pillars.includes(draft.pillar)) problem(["pillar"], `${draft.pillar} is no pillar of strategy.md: ${rules.pillars.join(", ")}`);
  if (draft.format === "reel" ? !script.length : !slides.length) problem(["format"], `a ${draft.format} needs ${draft.format === "reel" ? "a script" : "slides"}`);
  if (draft.status === "approved" && !draft.approved_by) problem(["status"], "approved, but approved_by names nobody");
  if ((draft.sources ?? []).length < (w.sources ?? 0)) problem(["sources"], `needs ${w.sources} source, with its link`);
  if (finished) for (const tag of missingTags(draft)) problem(["status"], `a finished draft needs its ${tag}`);
  if (draft.topic && rules.topics.length && !rules.topics.includes(draft.topic)) problem(["topic"], `${draft.topic} is no topic of topics.yaml: ${rules.topics.join(", ")}`);

  for (const { path, where, text } of all) {
    for (const entry of w.never) { const hit = names(text, entry); if (hit) problem(path, `${where}: never "${hit}"`); }
    for (const entry of address[w.address]) { const hit = names(text, entry); if (hit) problem(path, `${where}: "${hit}", but the brand says ${w.address}`); }
    for (const sentence of text.split(/(?<=[.!?…])\s+|\n+/)) if (countWords(sentence).length > w.sentence) problem(path, `${where}: a sentence of ${countWords(sentence).length} words, ${w.sentence} is the most: "${sentence.slice(0, 50)}…"`);
    const open = text.match(/\[[^\]]+:[^\]]*\]/);
    if (open) (draft.status === "approved" ? problem : note)(path, `${where}: a person has to fill ${open[0]}`);
  }
  const whole = all.map((t) => t.text).join("\n"), loud = whole.match(/!/g)?.length ?? 0, emoji = whole.match(/\p{Extended_Pictographic}/gu)?.length ?? 0;
  if (loud > w.exclamations) problem(["caption"], `${loud} exclamation marks, ${w.exclamations} allowed`);
  if (emoji > w.emoji) problem(["caption"], `${emoji} emoji, ${w.emoji} allowed`);

  const [least, most] = w.caption[draft.format], length = countWords(caption).length;
  if (!length && least > 0) problem(["caption"], "the caption is missing");
  else if (length < least || length > most) problem(["caption"], `the caption has ${length} words, ${least} to ${most} fit a ${draft.format}`);
  const first = [caption, script[0]?.say, texts(slides[0] ?? {})[0]].filter((t): t is string => Boolean(t)).map(unmarked);
  for (const entry of w.openings_not) if (first.some((t) => t.toLowerCase().startsWith(entry.toLowerCase()))) problem(["caption"], `never opens with "${entry}"`);
  const last = caption.trim().split(/(?<=[.!?…])\s+|\n+/).at(-1) ?? "";
  for (const entry of w.endings_not) if (names(last, entry)) problem(["caption"], `never ends with "${entry}"`);
  if (w.question_end && draft.format === "post" && !last.endsWith("?")) note(["caption"], "the text does not end with a question; a sentence that stays is fine too");
  if ((draft.hashtags ?? []).length > w.hashtags) problem(["hashtags"], `${draft.hashtags?.length} hashtags, ${w.hashtags} is the most`);

  if (draft.format === "carousel" && (slides.length < w.slides[0] || slides.length > w.slides[1])) problem(["slides"], `${slides.length} slides, ${w.slides[0]} to ${w.slides[1]} are wanted`);
  slides.forEach((s, i) => { const n = countWords(texts(s).join(" ")).length; if (n > w.slide_words) problem(["slides", i], `slide ${i + 1}: ${n} words, ${w.slide_words} is the most`); });
  script.forEach((line, i) => {
    if (!line.big) return;
    const said = countWords(line.say).map((x) => x.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")), big = line.big.toLowerCase().split(" "), at = said.findIndex((_, n) => big.every((b, k) => said[n + k] === b));
    if (at < 0) problem(["script", i], `line ${i + 1}: "${line.big}" is not said there`);
    else if (at > 4 || said.length - at - big.length > 4) problem(["script", i], `line ${i + 1}: more than four words before or after "${line.big}", split the line`);
    if (weak(line.big)) problem(["script", i], `line ${i + 1}: "${line.big}" carries no meaning and cannot be the large word`);
  });
  if (script.length && !script.some((l) => l.big)) note(["script"], "no line has a large word");
  if (/\d/.test(whole) && !(draft.sources ?? []).length) note(["sources"], "there are numbers and no source: is each one calculated in the text or called an example?");
  const unique = (list: Issue[]) => [...new Map(list.map((i) => [i.message, i])).values()];
  return { problems: unique(problems), notes: unique(notes) };
}
