// What is due for a brand: the slots of the next days, the events that are coming and last month's results.
import { BrandError } from "../brand/problem.ts";
import { loadBrand, loadCalendar, loadPublishing, loadStrategy } from "../brand/repo.ts";
import { coming, plan, today, type Coming, type Planned } from "./plan.ts";
import { resultsFile, summarize, type Summary } from "./results.ts";

export interface Due {
  brand: string;
  from: string;
  days: number;
  active: boolean;
  slots: Planned[];
  event_days: { when: string; pillar: string; format: string; if?: string | undefined }[];
  events: Coming[];
  results: Summary | null;
}

export function due(root: string, { days = 14, from, results }: { days?: number; from?: string | undefined; results?: string | undefined } = {}): Due {
  if (!Number.isInteger(days) || days < 1 || days > 366) throw new BrandError("days is a whole number from 1 to 366");
  const brand = loadBrand(root).data, publishing = loadPublishing(root).data, date = from ?? today(brand.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new BrandError(`${date} is no date: write it as 2027-01-31`);
  const file = results ?? resultsFile(root, date);
  return {
    brand: brand.slug, from: date, days, active: publishing.active,
    slots: plan(publishing, loadStrategy(root).pillars, date, days),
    event_days: publishing.active ? publishing.event_days ?? [] : [],
    events: coming(loadCalendar(root), date),
    results: file ? summarize(root, file) : null,
  };
}
