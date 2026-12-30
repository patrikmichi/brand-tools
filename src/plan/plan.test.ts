import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { calendarSchema, publishingSchema } from "../schemas/strategy.ts";
import { change, sampleBrand } from "../testing/fixture.ts";
import { due } from "./index.ts";
import { coming, plan, today } from "./plan.ts";

const publishing = publishingSchema.parse({
  channels: ["instagram"], months: { "2027-01": "Repair", "2027-02": "Patience" },
  week: [{ day: "mon", time: "20:00", pillar: "month", format: "reel" }, { day: "sun", time: "18:00", pillar: "rotate", format: "post", every: 2 }],
});

test("the pillar of the month leads, and a month without one is left out", () => {
  const slots = plan(publishing, ["Repair", "Patience"], "2026-12-28", 70).filter((s) => s.day === "mon");
  assert.ok(slots.length > 6);
  assert.ok(slots.every((s) => s.pillar === (s.date < "2027-02" ? "Repair" : "Patience") && s.date >= "2027-01-01" && s.date < "2027-03"));
});
test("every second week is left out, and rotating pillars take turns", () => {
  const sundays = plan(publishing, ["Repair", "Patience", "Third"], "2027-01-04", 84).filter((s) => s.day === "sun");
  assert.equal(sundays.length, 6);
  assert.ok(new Set(sundays.map((s) => s.pillar)).size > 1);
  assert.deepEqual(plan({ ...publishing, active: false }, ["Repair"], "2027-01-04", 30), []);
});
test("an event shows as many weeks ahead as it says, also over the new year", () => {
  const events = [{ name: "Fair", date: "2027-02-13", weeks_ahead: 2 }, { name: "New year", date: "01-01", weeks_ahead: 1 }];
  assert.deepEqual(coming(events, "2027-01-29"), []);
  assert.deepEqual(coming(events, "2027-01-30").map((e) => [e.name, e.in_days]), [["Fair", 14]]);
  assert.deepEqual(coming(events, "2026-12-28").map((e) => e.date), ["2027-01-01"]);
  assert.deepEqual(coming(events, "2027-02-14"), []);
});
test("today is counted in the time zone of the brand", () => {
  assert.equal(today("Pacific/Auckland", new Date("2027-01-01T12:00:00Z")), "2027-01-02");
});
test("the results of last month come with the plan", () => {
  const root = sampleBrand();
  assert.equal(due(root, { from: "2027-02-01" }).results, null);
  writeFileSync(join(root, "vault", "06-content-plan", "results-2027-01.yaml"), "month: 2027-01\nposts:\n  - { title: Lamp, pillar: Repair, format: carousel, metrics: { reach: 100, saves: 4 } }\n  - { title: Tap, pillar: Repair, format: post, metrics: { reach: 300, saves: null } }\n");
  const found = due(root, { from: "2027-02-01", days: 7 });
  assert.deepEqual(found.results?.totals, { reach: 400, saves: 4 });
  assert.deepEqual(found.results?.pillars, [{ name: "Repair", posts: 2, medians: { reach: 200, saves: 4 } }]);
  assert.equal(found.results?.best[0]?.title, "Tap");
  assert.ok(found.slots.length > 0);
  change(root, "strategy/publishing.yaml", "channels:", "active: false\nchannels:");
  assert.deepEqual(due(root, { from: "2027-02-01" }).slots, []);
});

test("rotating pillars take turns in a slot of every second week", () => {
  const sundays = plan(publishing, ["Repair", "Patience"], "2027-01-04", 56).filter((s) => s.day === "sun");
  assert.deepEqual(sundays.map((s) => s.pillar), sundays.map((_, i) => (i % 2 ? sundays[1] : sundays[0])?.pillar));
  assert.notEqual(sundays[0]?.pillar, sundays[1]?.pillar);
});
test("an event with a fixed start ends after that start, whatever year is asked about", () => {
  const events = [{ name: "Holidays", date: "2027-12-30", end: "01-02", weeks_ahead: 1 }];
  assert.deepEqual(coming(events, "2028-07-01"), []);
  assert.equal(coming(events, "2028-01-01")[0]?.end, "2028-01-02");
});
test("a date that is in no calendar is refused", () => {
  const root = sampleBrand();
  for (const from of ["2027-02-29", "2027-04-31", "2027-13-01"]) assert.throws(() => due(root, { from }), /is no date/);
  for (const date of ["04-31", "2027-02-29"]) assert.equal(calendarSchema.safeParse({ events: [{ name: "x", date, weeks_ahead: 1 }] }).success, false, date);
  assert.equal(calendarSchema.safeParse({ events: [{ name: "x", date: "02-29", weeks_ahead: 1 }] }).success, true);
  assert.deepEqual(coming([{ name: "Leap", date: "02-29", weeks_ahead: 4 }], "2027-02-20"), []);
  assert.equal(publishingSchema.safeParse({ channels: [], week: [], months: { "2027-13": "x" } }).success, false);
});
