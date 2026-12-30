// The results of a month, as the hub exports them or a person writes them down. A value that was not reported is null.
import { z } from "zod";

const metrics = z.record(z.string(), z.number().nullable());
const text = z.string().optional();

export const resultsSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "a month as 2027-01"),
  posts: z.array(z.object({ title: z.string(), date: z.coerce.string().optional(), network: text, format: text, pillar: text, topic: text, hook: text, cta: text, link: text, metrics })),
  watched: z.array(z.object({ network: z.string(), account: z.string(), link: text, format: text, metrics })).optional(),
});
export type Results = z.infer<typeof resultsSchema>;
