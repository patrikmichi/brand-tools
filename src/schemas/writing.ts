// The frontmatter of writing/writing.md: the rules a program can check. A word that ends with * stands for all its endings.
import { z } from "zod";

const count = z.number().int().min(0);
const range = z.tuple([count, count]);
const words = z.array(z.string().min(1));

export const writingSchema = z.strictObject({
  language: z.string().regex(/^[a-z]{2}$/),
  address: z.enum(["ty", "vy", "none"]),
  exclamations: count,
  emoji: count,
  sentence: count,
  caption: z.strictObject({ reel: range, carousel: range, post: range, story: range }),
  slides: range,
  slide_words: count,
  hashtags: count,
  sources: count.optional(),
  question_end: z.boolean().optional(),
  openings_not: words,
  endings_not: words,
  never: words,
});
export type Writing = z.infer<typeof writingSchema>;
