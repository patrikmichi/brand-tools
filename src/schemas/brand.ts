import { z } from "zod";

export const SYSTEMS = ["news", "gpx"] as const;

const zone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "not a time zone such as Europe/Prague");

export const brandSchema = z.strictObject({
  format: z.literal(1, "the version of the format must be 1: update brand-tools for a newer one"),
  name: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower case letters, numbers and dashes"),
  kind: z.enum(["person", "company", "faceless", "avatar"]).nullable(),
  languages: z.array(z.string().regex(/^[a-z]{2}$/, "a two letter language code such as en")).min(1),
  timezone: zone,
  channels: z.array(z.strictObject({ network: z.string().min(1), account: z.string().nullable() })),
  systems: z.array(z.enum(SYSTEMS)),
});
export type BrandFile = z.infer<typeof brandSchema>;
