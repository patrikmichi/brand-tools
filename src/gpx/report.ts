// What a route is made of, in numbers.
import { ascent, climbs, crosswinds, length, type Climb, type Spot } from "./route.ts";

export interface Report { length_km: number; ascent_m: number; highest_m: number; climbs: Climb[]; crosswinds: [number, number][] }

const one = (value: number) => Math.round(value * 10) / 10;

export const report = (spots: Spot[], wind?: number): Report => ({
  length_km: one(length(spots)),
  ascent_m: Math.round(ascent(spots)),
  highest_m: Math.round(Math.max(...spots.map((p) => p.ele))),
  climbs: climbs(spots).map((c) => ({ from: one(c.from), to: one(c.to), gain: Math.round(c.gain), average: one(c.average), steepest: one(c.steepest), category: c.category })),
  crosswinds: wind === undefined ? [] : crosswinds(spots, wind).map(([a, b]) => [one(a), one(b)]),
});

export function describe(found: Report): string {
  const lines = [`${found.length_km.toFixed(1)} km, ${found.ascent_m} m up, highest point ${found.highest_m} m`];
  for (const c of found.climbs) lines.push(`climb at km ${c.from.toFixed(1)} to ${c.to.toFixed(1)}: ${(c.to - c.from).toFixed(1)} km, ${c.average.toFixed(1)}% average, 300 m at ${c.steepest.toFixed(1)}%, about category ${c.category}`);
  for (const [a, b] of found.crosswinds) lines.push(`wind from the side at km ${a.toFixed(1)} to ${b.toFixed(1)}`);
  lines.push("Categories are an estimate from length and gradient. Take the official ones, names and sprints from the organizer.");
  return lines.join("\n");
}
