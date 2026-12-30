// Turns a finished note into a draft, word for word. The text is written, reviewed and approved in the note;
// here it only gets its pictures. The key words are left to choose.
import { BrandError } from "../brand/problem.ts";
import type { Content } from "../brand/repo.ts";
import { parseNote } from "../brand/yaml.ts";
import { CTAS, HOOKS, noteSchema, type Draft, type DraftSlide } from "../schemas/draft.ts";

const quotes = (text: string) => text.replace(/^["„](.*)[“"]$/s, "$1").trim();
const lines = (text: string) => text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
// Bold marks and line breaks belong to the note, not to the text.
const clean = (value: string) => value.replaceAll("**", "").replace(/[ \t]+$/gm, "").trim();
const one = <T extends string>(list: readonly T[], value: unknown) => list.find((v) => v === value);

export function imported(text: string, content: Pick<Content, "topics">, file = "note.md"): Draft {
  const note = parseNote(text, noteSchema, file), head = note.data, body = note.body;
  const format = one(["reel", "carousel", "post"] as const, head.format);
  if (!format) throw new BrandError(`${file}: format is ${head.format ?? "missing"}, only reel, carousel and post get pictures`);
  const heading = body.match(/^# (.+)$/m)?.[1]?.trim() ?? head.title ?? head.topic ?? "";
  const sections = [...body.matchAll(/^(#{2,3}) (.+)\n([\s\S]*?)(?=^#{2,3} |(?![\s\S]))/gm)].map((m) => ({ name: (m[2] as string).trim(), text: (m[3] as string).trim() }));
  const find = (...names: string[]) => sections.find((s) => names.some((n) => s.name.toLowerCase().startsWith(n)) && s.text)?.text;
  // Only what names a date and a person was approved.
  const approved = head.stage === "final" && Boolean(head.approved_at?.trim()) && Boolean(head.approved_by?.trim());
  const hook = one(HOOKS, head.hook), cta = one(CTAS, head.cta);
  const base = {
    title: heading, pillar: String(head.pillar ?? head.dimension ?? ""), format,
    ...(head.topic && content.topics.includes(head.topic) ? { topic: head.topic } : {}), ...(hook ? { hook } : {}), ...(cta ? { cta } : {}),
    status: approved ? ("approved" as const) : ("draft" as const), approved_by: approved ? (head.approved_by as string) : null, sources: [], hashtags: [],
  };
  if (format === "carousel") {
    const said = sections.filter((s) => /^(slajd|slide)\s*\d+/i.test(s.name)).map((s) => clean(s.text).replace(/\n+/g, " "));
    if (!said.length) throw new BrandError(`${file}: the note has no slides, they are headings like ### Slide 1`);
    const slides = said.map((t, i): DraftSlide => i === 0 ? { template: "hook", title: t } : i === said.length - 1 && t.endsWith("?") ? { template: "question", title: t, options: [] } : { template: "statement", text: t, tone: i % 2 ? "pale" : "dark" });
    return { ...base, caption: clean(find("popis", "caption") ?? ""), slides };
  }
  if (format === "reel") {
    const spoken = [find("hook"), find("rozvinutie", "development"), find("záver", "ending")];
    if (spoken.some((s) => !s)) throw new BrandError(`${file}: the note needs the sections Hook, Rozvinutie (Development) and Záver (Ending)`);
    const script = spoken.flatMap((s) => lines(clean(s as string))).flatMap((l) => l.split(/(?<=[.!?…][“"]?)\s+(?=[\p{Lu}„"])/u)).map((say) => ({ say }));
    return { ...base, caption: clean(find("popis", "caption") ?? ""), script, cover: { template: "hook", title: quotes(heading) } };
  }
  const post = find("text", "post");
  if (!post) throw new BrandError(`${file}: the note has no text under ## Text`);
  return { ...base, caption: clean(post), slides: [{ template: "hook", title: quotes(heading) }] };
}
