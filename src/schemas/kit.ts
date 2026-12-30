// design/kit.yaml: the look of a brand, used by posts, videos and the preview page. null means undecided.
import { z } from "zod";

// What the preview page can draw for a signature element, and the fields it can draw behind a scene.
export const SIGN_NAMES = ["ascii", "grid", "mesh", "glass", "sharpen", "waves", "curve", "opening", "written", "strip", "wind", "marker"] as const;
export const FIELD_NAMES = ["mesh", "water", "window", "sun", "ascii", "wind"] as const;

const text = z.string().min(1);
const open = text.nullable();
const colors = z.record(z.string(), z.string().nullable());
const type = z.strictObject({
  family: open,
  weights: z.array(z.number().int().min(100).max(900)),
  case: z.enum(["sentence", "upper"]).optional(),
  tracking: z.number().optional(),
  style: z.string().optional(),
  posts: z.number().positive().optional(),
  use: z.string().optional(),
});

// `files` maps a weight to a font file of the brand; without it the family comes from `css` or Google Fonts.
const fontSource = z.strictObject({
  files: z.record(z.string(), text).optional(),
  css: z.url().optional(),
  substitute: text.optional(),
  italic: z.boolean().optional(),
  slants: z.boolean().optional(),
});

export const kitSchema = z.strictObject({
  claim: open,
  source: text,
  colors: z.object({
    background: open, text: open, muted: open, accent: open, on_accent: open,
    dark: z.strictObject({ background: open, text: open, accent: open }),
    series: z.record(z.string(), text).optional(),
    support: colors.optional(),
  }).catchall(z.union([z.string(), z.array(z.string()), z.null()])),
  type: z.strictObject({ heading: type, body: type, accent: type.nullable(), install: open }),
  fonts: z.record(z.string(), fontSource),
  logo: z.strictObject({ on_light: open, on_dark: open, wordmark: open, on_posts: z.boolean().optional(), on_covers: z.boolean().optional(), rules: open }),
  signature: z.array(z.strictObject({ element: text, build: text, use: text, preview: z.enum(SIGN_NAMES).optional() })).nullable(),
  imagery: z.strictObject({ style: text, folder: text, prompt: open, rules: open }).nullable(),
  ornament: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("drawn") }),
    z.strictObject({ kind: z.literal("waves"), file: text, plain: z.boolean().optional(), on_dark: z.array(text), on_accent: z.array(text), on_light: z.array(text) }),
  ]).nullable(),
  content: z.strictObject({ formats: z.array(text), about: z.array(text), action: text }).nullable(),
  // `font` is for speech, `key` for the word that matters; `mark` puts a bar under it or slants it instead of coloring it.
  captions: z.strictObject({ font: open, key: open, mark: z.enum(["marker", "italic"]).optional(), color: open, highlight: open, background: open }),
  motion: z.strictObject({ feel: open, avoid: z.array(text) }),
  look: z.strictObject({ grade: open, lut: open }),
  voice: z.strictObject({ presenter: open, ai_voice: open, tone: open }),
  avoid: z.array(text),
  // The picture behind cards and reels. `corner` is a part of the width, `grain` 0 to 1.
  scene: z.strictObject({
    field: z.enum(FIELD_NAMES),
    enter: z.enum(["scramble", "blur", "rise", "slam", "wipe"]),
    align: z.literal("left").optional(),
    wires: z.literal("square").optional(),
    grain: z.number().min(0).max(1),
    corner: z.number().min(0),
    colors: z.array(text).optional(),
    light: z.array(text).optional(),
  }),
  // A one-colored drawing that runs along the curved line of the preview page.
  mark: text.optional(),
});
export type Kit = z.infer<typeof kitSchema>;
export type TypeSpec = z.infer<typeof type>;
export type FontSource = z.infer<typeof fontSource>;
export type Scene = Kit["scene"];
