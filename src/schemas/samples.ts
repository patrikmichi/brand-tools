// visuals/samples.yaml and the posts that are rendered: a list of slides, each names a template and brings its texts.
import { z } from "zod";

export const postSchema = z.strictObject({
  name: z.string().min(1),
  format: z.string().min(1),
  // The slides of a carousel belong together and say that there is more.
  carousel: z.boolean().optional(),
  series: z.string().optional(),
  slides: z.array(z.looseObject({ template: z.string().min(1) })).min(1),
});
export const postsSchema = z.array(postSchema);
export type Post = z.infer<typeof postSchema>;

const words = z.string();
const point = z.tuple([z.number(), z.number()]);
// visuals/video/samples.yaml: sample texts for the reel layouts of the preview page. Nothing there is a claim of the brand.
export const reelsSchema = z.strictObject({
  list: z.strictObject({ title: words, items: z.array(words).min(1) }),
  sum: z.strictObject({ label: words, target: words, op: z.enum(["×", "÷"]), per: words, targetTag: words, perTag: words, result: words, unit: words }),
  advice: z.strictObject({ label: words, hold: words, words: z.array(words).min(1) }),
  demo: z.strictObject({ title: words, second: words, rows: z.array(words), say: words, route: z.strictObject({ from: words, to: words, points: z.array(point).min(2), hot: point }).optional() }),
  split: z.strictObject({ headline: z.array(words).min(1), say: words, word: words }),
  depth: z.strictObject({ setup: words, payoff: words, say: words }),
  speech: z.strictObject({ line: words, key: words, width: z.number().optional() }),
});
export type ReelSamples = z.infer<typeof reelsSchema>;
