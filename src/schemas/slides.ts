// What the slides of the built-in templates bring. A brand's own template takes what it likes; these fields are checked
// where the shared markup reads them, so that a missing or wrong one is named and nothing of it becomes markup.
import { z } from "zod";

const words = z.string();
// A short text that is only shown: a number needs no quotes.
const text = z.union([z.string(), z.number()]);
const number = z.number();
const point = z.tuple([number, number]);
const list = z.array(text);
const chips = list.optional();
const side = z.looseObject({ label: text, text: words });

export const focusSchema = z.string().regex(/^[\p{L}\p{N}%. -]+$/u, 'a position such as "30% 20%"');
const picture = z.looseObject({ photo: words.optional(), focus: focusSchema.optional() });
// What every slide can bring, also one of an own template: its name, its ground and its picture.
const slideSchema = z.looseObject({
  template: z.string().regex(/^[\w-]+$/, "a template name of letters, numbers and dashes"),
  tone: z.enum(["dark", "pale", "accent"]).optional(),
  series: words.optional(),
  photo: words.optional(),
  focus: focusSchema.optional(),
});

type Fields = Record<string, unknown>;
const places = { from: text, to: text };
const course = { points: z.array(point).min(2), hot: z.tuple([z.number().int(), z.number().int()]) };
const flag = z.looseObject({ kind: z.enum(["start", "sprint", "climb", "finish"]), label: text.optional() });
const profile = (value: unknown) =>
  z.looseObject(value && typeof value === "object" && "gpx" in value
    ? { gpx: words, flags: z.array(flag.extend({ km: number })).optional(), ...places }
    : { points: z.array(point).min(1), flags: z.array(flag.extend({ x: number })), ...places });

const BUILT_IN: Record<string, (slide: Fields) => z.ZodRawShape> = {
  hook: () => ({ chips, title: words, text: text.optional() }),
  point: () => ({ number: text.optional(), title: words, text }),
  compare: () => ({ before: side, after: side }),
  checklist: () => ({ title: words, items: list }),
  statement: () => ({ text: words, name: text.optional() }),
  news: () => ({ chips, title: words, text, source: text.optional() }),
  offer: () => ({ chips, title: words, facts: z.array(z.looseObject({ name: text, value: text })), action: text }),
  question: () => ({ title: words, options: list }),
  cta: () => ({ title: words, text: text.optional(), action: text }),
  card: () => ({ title: words, text: text.optional(), action: text.optional() }),
  overlap: () => ({ over: words, under: words }),
  pair: () => ({ title: words, text, photos: z.tuple([picture, picture]) }),
  spread: () => ({ over: words, small: text, under: words }),
  quote: () => ({ name: text, text }),
  stat: () => ({ value: text, text }),
  cover: (slide) => ({ chips, title: words, profile: profile(slide.profile).optional() }),
  ratings: () => ({ title: words, rows: z.array(z.looseObject({ stars: z.number().int().min(0).max(10), names: text })) }),
  times: () => ({ title: words, rows: z.array(z.looseObject({ time: text, names: text })) }),
  map: (slide) => ({ title: words, text, ...places, ...("gpx" in slide ? { gpx: words, wind: number.optional(), hot: z.array(point).optional() } : course) }),
  climb: (slide) => ({ title: words, name: text, ...("gpx" in slide ? { gpx: words, facts: list.optional(), km: point.optional() } : { facts: list, ...course }) }),
};

const said = (schema: z.ZodType, value: unknown): string[] => schema.safeParse(value).error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];

// What is wrong with the fields a built-in template of this name reads; nothing for another name.
export function fieldProblems(slide: Fields): string[] {
  const name = String(slide.template), shape = Object.hasOwn(BUILT_IN, name) ? BUILT_IN[name] : undefined;
  return shape ? said(z.looseObject(shape(slide)), slide) : [];
}
export const commonProblems = (slide: Fields): string[] => said(slideSchema, slide);
