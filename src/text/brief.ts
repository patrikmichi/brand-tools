// Everything whoever writes a post needs: the rules, the strategy and a draft to fill.
import { BrandError } from "../brand/problem.ts";
import type { Content } from "../brand/repo.ts";
import { plan, today } from "../plan/plan.ts";
import { CTAS, HOOKS } from "../schemas/draft.ts";
import { FORMAT_KINDS, type FormatKind } from "../schemas/strategy.ts";

export interface BriefOptions { pillar?: string | undefined; format?: string | undefined; series?: string | undefined; topic?: string | undefined }

const LANGUAGES: Record<string, string> = { en: "English", sk: "Slovak", cs: "Czech", de: "German" };

const skeleton = (pillar: string, format: FormatKind, content: Content, options: BriefOptions, series?: string) => `title: ""
pillar: ${JSON.stringify(pillar)}
format: ${format}
${series ? `series: ${JSON.stringify(series)}\n` : ""}${options.topic ? `topic: ${JSON.stringify(options.topic)}` : `# topic: one of ${content.topics.join(", ")}`}
# hook: one of ${HOOKS.join(", ")}
# cta: one of ${CTAS.join(", ")}
status: draft # a person sets approved, with approved_by
approved_by: null
sources: [] # { what: the claim, url: the page that was opened, date: 2026-01-31 }
${format === "reel" ? `script: # one line for each breath; big is the word that stands large, with at most four words before and after it
  - { say: "", big: "", shot: "" }
cover: { template: hook, title: "" } # the key word between *stars*` : `slides: # the templates and their fields are in docs/brand-repository.md of brand-tools
  - { template: hook, title: "" } # the key word between *stars*`}
caption: |
  
hashtags: []
`;

export function brief(content: Content, options: BriefOptions = {}): string {
  const date = today(content.brand.timezone);
  const next = plan(content.publishing, content.pillars, date, 14).find((s) => (!options.pillar || s.pillar === options.pillar) && (!options.format || s.format === options.format));
  const pillar = options.pillar ?? next?.pillar ?? content.pillars[0], format = (options.format ?? next?.format ?? "post") as FormatKind;
  if (!pillar || !content.pillars.includes(pillar)) throw new BrandError(`${pillar} is no pillar: ${content.pillars.join(", ")}`);
  if (!FORMAT_KINDS.includes(format)) throw new BrandError(`${format} is no format: ${FORMAT_KINDS.join(", ")}`);
  if (options.topic && content.topics.length && !content.topics.includes(options.topic)) throw new BrandError(`${options.topic} is no topic: ${content.topics.join(", ")}`);
  const series = options.series ?? (next?.pillar === pillar && next.format === format ? next.series : undefined), w = content.writing, [least, most] = w.caption[format];
  return `# Brief: ${content.brand.name}, ${format}, ${pillar}${series ? `, ${series}` : ""}
Topic: ${options.topic ?? "open. Propose three from the pillar, each as its first sentence, and let the person pick."}

1. Read the rules below, then write in ${LANGUAGES[w.language] ?? w.language}. The first sentence decides; write five and keep one.
2. Fill the draft at the end. Caption ${least} to ${most} words${format === "carousel" ? `, ${w.slides[0]} to ${w.slides[1]} slides of at most ${w.slide_words} words` : ""}, at most ${w.hashtags} hashtags.
3. What only the person knows stays open as [NAME: what is missing]. Nothing is invented: no experience, number, quote or client.
4. Every claim from outside gets its page in sources. Open the page.
5. \`brand draft <draft.yaml>\` until it has no problems, then go through the questions at the end of the rules.
6. \`brand render <draft.yaml>\` and look at the pictures. Hand them to the person; only a person approves.

---
${content.strategy.trim()}

---
${content.guide}

## Draft
\`\`\`yaml
${skeleton(pillar, format, content, options, series)}\`\`\`
`;
}
