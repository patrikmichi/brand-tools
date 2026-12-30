// The results of a month, as the hub exports them or a person writes them down. A value that was not reported is null.
import { z } from "zod";
import { month } from "./strategy.ts";
import { written } from "./written.ts";

const metrics = z.record(z.string(), z.number().nullable());
const text = z.string().optional();

export const resultsSchema = z.object({
  month,
  posts: z.array(z.object({ title: z.string(), date: written, network: text, format: text, pillar: text, topic: text, hook: text, cta: text, link: text, metrics })),
  watched: z.array(z.object({ network: z.string(), account: z.string(), link: text, format: text, metrics })).optional(),
});
export type Results = z.infer<typeof resultsSchema>;
