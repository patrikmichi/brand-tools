// The files of systems/: what the news tracker reads and how routes are drawn.
import { z } from "zod";

// `first` marks a maker or organizer speaking for itself, the others report about it. `only` keeps titles with one of the words, `days` looks back further than asked.
export const sourceSchema = z.strictObject({
  name: z.string().min(1),
  url: z.string().regex(/^https?:\/\//, "an address that starts with http:// or https://"),
  kind: z.enum(["feed", "hackernews", "github", "papers"]),
  first: z.boolean().optional(),
  only: z.array(z.string().min(1)).optional(),
  days: z.number().positive().optional(),
});
export type Source = z.infer<typeof sourceSchema>;

// `pages` have no open feed; whoever writes reads them.
export const newsSchema = z.strictObject({ sources: z.array(sourceSchema), pages: z.array(z.url()).optional() });

// `wind` is where it usually comes from, in degrees. A profile box is at least `profile_height` meters high, so a flat stage stays flat.
export const gpxSchema = z.strictObject({ wind: z.number().min(0).max(360).optional(), profile_height: z.number().positive().optional() });
