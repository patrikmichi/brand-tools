import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ascent, climbs, crosswinds, length, plan, profile, track } from "./route.ts";

// Builds a track from legs: km, gradient in percent and heading in degrees. `noise` shakes the heights.
const gpx = (legs: [number, number, number][], noise = 0) => {
  let lat = 46, lon = 3, ele = 200, n = 0;
  const points: string[] = [];
  const add = () => points.push(`<trkpt lat="${lat}" lon="${lon}"><ele>${ele + noise * Math.sin(n++ * 2.7)}</ele></trkpt>`);
  add();
  for (const [km, grade, heading] of legs) for (let i = 0; i < km * 50; i++) {
    lat += (20 * Math.cos((heading * Math.PI) / 180)) / 110_574;
    lon += (20 * Math.sin((heading * Math.PI) / 180)) / (111_320 * Math.cos((46 * Math.PI) / 180));
    ele += (20 * grade) / 100;
    add();
  }
  return `<gpx><trk><trkseg>${points.join("\n")}</trkseg></trk></gpx>`;
};

const close = (value: number | undefined, wanted: number, within = 0.5) => assert.ok(Math.abs((value ?? Number.NaN) - wanted) <= within, `${value} is not ${wanted}`);

describe("route", () => {
  test("measures length and ascent, also with noisy heights", () => {
    const spots = track(gpx([[10, 0, 90], [5, 6, 90], [5, -6, 90]], 1));
    close(length(spots), 20, 0.05);
    assert.ok(ascent(spots) > 285 && ascent(spots) < 310);
  });
  test("finds a climb without its flat run-in", () => {
    const found = climbs(track(gpx([[10, 0, 90], [5, 6, 90], [5, -6, 90]])));
    assert.equal(found.length, 1);
    const [climb] = found;
    close(climb?.from, 10);
    close(climb?.to, 15);
    close(climb?.average, 6);
    assert.equal(climb?.category, "3");
  });
  test("keeps two climbs apart and a flat stage empty", () => {
    assert.equal(climbs(track(gpx([[3, 7, 0], [3, -7, 0], [4, 5, 0]]))).length, 2);
    assert.equal(climbs(track(gpx([[30, 0.2, 0]]))).length, 0);
  });
  test("finds wind from the side by the heading of the road", () => {
    const spots = track(gpx([[10, 0, 0], [10, 0, 90]]));
    const found = crosswinds(spots, 270);
    assert.equal(found.length, 1);
    close(found[0]?.[0], 0);
    close(found[0]?.[1], 10);
  });
  test("draws north up, in the true shape and inside the box", () => {
    const spots = track(gpx([[10, 0, 0], [10, 0, 90]]));
    const { at } = plan(spots, 1.5), [a, b, c] = [spots[0], spots[200], spots.at(-1)].map((p) => at(p as (typeof spots)[number])) as [[number, number], [number, number], [number, number]];
    assert.ok(b[1] < a[1] && c[0] > b[0]);
    close(Math.abs(b[1] - a[1]), (c[0] - b[0]) * 1.5);
    for (const [x, y] of plan(spots, 1.5).line(spots)) assert.ok(x > 5 && x < 95 && y > 5 && y < 90);
  });
  test("keeps a flat profile flat", () => {
    const flat = profile(track(gpx([[20, 0.2, 90]])), { left: 6, right: 95, top: 30, bottom: 80 }, 800);
    const ys = flat.line(track(gpx([[20, 0.2, 90]]))).map(([, y]) => y);
    assert.ok(Math.max(...ys) - Math.min(...ys) < 4);
  });
  test("says what is wrong with a file", () => {
    assert.throws(() => track("<gpx></gpx>"), /no track/);
    assert.throws(() => track('<trkpt lat="1" lon="1"/><trkpt lat="1.1" lon="1"/>'), /without a height/);
  });
});
