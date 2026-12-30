// The files of strategy/: the publishing plan, watched accounts, topics and the calendar.
import { z } from "zod";

export const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export const FORMAT_KINDS = ["reel", "carousel", "post", "story"] as const;
export type FormatKind = (typeof FORMAT_KINDS)[number];

const text = z.string().min(1);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'a time such as "09:00"');
// Whether a date as 2027-03-21 is in the calendar; 2027-02-29 is not.
export const isDate = (value: string) => {
  const at = Date.parse(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(at) && new Date(at).toISOString().startsWith(value);
};
// A date for every year is held against a leap year.
const date = z.string().refine((value) => isDate(value.length === 5 ? `2028-${value}` : value), "a date as 2027-03-21, or 03-21 for every year");
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "a month as 2027-01");

// `rotate` as a pillar takes turns by the week, `month` is the one that `months` names.
const slot = z.strictObject({
  day: z.enum(DAYS),
  time,
  pillar: text,
  format: z.enum(FORMAT_KINDS),
  series: text.optional(),
  every: z.number().int().positive().optional(),
  note: z.string().optional(),
});

export const publishingSchema = z.strictObject({
  active: z.boolean().default(true),
  channels: z.array(text),
  months: z.record(month, text).optional(),
  week: z.array(slot),
  // Posts that follow an event and not the week, such as the evening before a match.
  event_days: z.array(z.strictObject({ when: text, pillar: text, format: z.enum(FORMAT_KINDS), if: text.optional() })).optional(),
  breaking: z.string().optional(),
});
export type Publishing = z.infer<typeof publishingSchema>;
export type Slot = z.infer<typeof slot>;

export const accountsSchema = z.strictObject({
  watched: z.array(z.strictObject({ network: text, account: text, note: z.string().optional() })),
});

export const topicsSchema = z.strictObject({
  topics: z.array(z.strictObject({ name: text, search: z.array(text).min(1) })).min(10, "10 to 20 topics with search words").max(20, "10 to 20 topics with search words"),
});

export const calendarSchema = z.strictObject({
  events: z.array(z.strictObject({ name: text, date, end: date.optional(), weeks_ahead: z.number().int().min(0).max(52), note: z.string().optional() })),
});
export type CalendarEvent = z.infer<typeof calendarSchema>["events"][number];
