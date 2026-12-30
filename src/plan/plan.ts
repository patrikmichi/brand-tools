// What goes out when, by the publishing plan, and which events of the calendar are coming.
import { DAYS, isDate, type CalendarEvent, type Publishing, type Slot } from "../schemas/strategy.ts";

export type Planned = Slot & { date: string };
export interface Coming { name: string; date: string; end?: string; note?: string; in_days: number }

const DAY = 86_400_000;
// Days are counted in UTC, so that no clock change moves a date.
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
const iso = (at: number) => new Date(at).toISOString().slice(0, 10);
const week = (at: number) => Math.floor((at / DAY + 3) / 7);
// An end on 29 February is the 28th in other years.
const real = (date: string) => (isDate(date) ? date : date.replace(/-02-29$/, "-02-28"));

// The date it is now in the time zone of the brand.
export const today = (timeZone: string, now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const addDays = (date: string, days: number) => iso(time(date) + days * DAY);

export function plan(publishing: Publishing, pillars: string[], from: string, count: number): Planned[] {
  if (!publishing.active) return [];
  return Array.from({ length: count }, (_, n) => time(from) + n * DAY).flatMap((at) => {
    const date = iso(at), month = date.slice(0, 7), day = DAYS[new Date(at).getUTCDay()];
    return publishing.week.filter((s) => s.day === day && week(at) % (s.every ?? 1) === 0).flatMap((s) => {
      // The pillars take turns each time the slot comes round, however many weeks lie between.
      const pillar = s.pillar === "rotate" ? pillars[Math.floor(week(at) / (s.every ?? 1)) % pillars.length] : s.pillar === "month" ? publishing.months?.[month] : s.pillar;
      // A month without a pillar is not planned yet.
      return pillar ? [{ ...s, pillar, date }] : [];
    });
  });
}

// Events that are as close as each one asks to be shown, until their last day.
export function coming(events: CalendarEvent[], from: string): Coming[] {
  const year = Number(from.slice(0, 4));
  return events.flatMap((event) => {
    const yearly = event.date.length === 5;
    for (const at of yearly ? [year - 1, year, year + 1] : [year]) {
      const date = yearly ? `${at}-${event.date}` : event.date;
      // 29 February comes only in a leap year.
      if (!isDate(date)) continue;
      const start = Number(date.slice(0, 4));
      const last = event.end ? (event.end.length === 5 ? real(`${event.end < date.slice(5) ? start + 1 : start}-${event.end}`) : event.end) : date;
      const away = Math.round((time(date) - time(from)) / DAY);
      if (time(last) >= time(from) && away <= event.weeks_ahead * 7) return [{ name: event.name, date, ...(event.end ? { end: last } : {}), ...(event.note ? { note: event.note } : {}), in_days: away }];
    }
    return [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}
