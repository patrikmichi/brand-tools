import { z } from "zod";

const side = z.number().int().min(200).max(4096);
export const formatsSchema = z.strictObject({
  formats: z.record(z.string().regex(/^[a-z0-9-]+$/, "use lower case letters, numbers and dashes"), z.strictObject({ width: side, height: side, use: z.string().optional() })),
});
export type Size = { width: number; height: number };

export const STANDARD_FORMATS: Record<string, Size> = {
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  wide: { width: 1920, height: 1080 },
  thumbnail: { width: 1280, height: 720 },
  newsletter: { width: 1200, height: 630 },
};
