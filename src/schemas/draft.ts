// A draft of a post, and the notes of vault/.
import { z } from "zod";
import { FORMAT_KINDS } from "./strategy.ts";

export const HOOKS = ["question", "claim", "number", "story", "how-to", "other"] as const;
export const CTAS = ["none", "comment", "save", "share", "link", "buy"] as const;
export const STAGES = ["00-inbox", "01-raw-ideas", "02-developed-ideas", "03-drafts", "04-final-content", "05-shot-material", "06-content-plan", "07-archive"] as const;
export type Stage = (typeof STAGES)[number];

const slide = z.looseObject({ template: z.string().min(1) });
// A line of a Reel. `big` is the word of `say` that stands large, `shot` what is seen.
const line = z.strictObject({ say: z.string(), big: z.string().optional(), shot: z.string().optional() });

export const draftSchema = z.strictObject({
  title: z.string(),
  pillar: z.string().min(1),
  format: z.enum(FORMAT_KINDS),
  series: z.string().optional(),
  topic: z.string().min(1).optional(),
  hook: z.enum(HOOKS).optional(),
  cta: z.enum(CTAS).optional(),
  status: z.enum(["draft", "approved"]),
  approved_by: z.string().nullish(),
  sources: z.array(z.strictObject({ what: z.string(), url: z.url(), date: z.coerce.string().optional() })).optional(),
  caption: z.string(),
  hashtags: z.array(z.string()).optional(),
  slides: z.array(slide).optional(),
  script: z.array(line).optional(),
  cover: slide.optional(),
});
export type Draft = z.infer<typeof draftSchema>;
export type DraftSlide = z.infer<typeof slide>;

// Notes keep whatever else their writer puts there.
export const noteSchema = z.looseObject({
  title: z.string().optional(),
  stage: z.string().optional(),
  format: z.string().optional(),
  pillar: z.string().optional(),
  topic: z.string().optional(),
  dimension: z.string().optional(),
  approved_at: z.coerce.string().optional(),
  approved_by: z.string().nullish(),
  hook: z.enum(HOOKS).optional(),
  cta: z.enum(CTAS).optional(),
});
export type NoteHead = z.infer<typeof noteSchema>;
