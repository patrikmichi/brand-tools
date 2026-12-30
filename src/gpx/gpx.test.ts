import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PNG } from "pngjs";
import { renderPosts } from "../render/render.ts";
import { gpx } from "./index.ts";
import { plan, track } from "./route.ts";
import { FIXTURES, sampleBrand, temporary } from "../testing/fixture.ts";

const cli = join(import.meta.dirname, "..", "cli", "main.ts"), stage = join(FIXTURES, "stage.gpx");

test("brand gpx gives length, ascent, climbs and overlays on a transparent ground", () => {
  const out = temporary("overlays");
  const said = execFileSync(process.execPath, [cli, "gpx", stage, "--out", out, "--frames", "3"], { encoding: "utf8", cwd: temporary("elsewhere") });
  assert.match(said, /40\.4 km, 514 m up/);
  assert.equal(said.match(/^climb at km/gm)?.length, 2);
  for (const file of ["profile.png", "map.png", "climb.png", "profile/0001.png", "map/0003.png"]) {
    const { data, width, height } = PNG.sync.read(readFileSync(join(out, file)));
    assert.deepEqual([width, height], [1920, 1080]);
    assert.equal(data[3], 0, `${file} has a ground`);
    assert.ok(data.some((value, i) => i % 4 === 3 && value === 255), `${file} is empty`);
  }
});

test("a brand draws its route as posts in its own colors", async () => {
  const root = sampleBrand();
  cpSync(stage, join(root, "visuals", "stage.gpx"));
  const slides = [
    { template: "cover", chips: ["Preview"], title: "A short, sharp *route*", profile: { gpx: "stage.gpx", from: "Start", to: "Finish" } },
    { template: "map", title: "Side wind", text: "These roads are open.", gpx: "stage.gpx", wind: 270, from: "Start", to: "Finish" },
    { template: "climb", title: "The long pull", name: "Hill two", gpx: "stage.gpx" },
    { template: "ratings", title: "Ones to watch", rows: [{ stars: 5, names: "Sam Reed" }] },
    { template: "times", title: "Best ascents", rows: [{ time: "00:00", names: "Sam Reed" }] },
  ];
  const posts = ["post", "story"].map((format) => ({ name: format, format, slides }));
  assert.equal((await renderPosts(root, posts, { out: temporary("out") })).length, 10);
});

test("frames are not written into a folder that is a link", async () => {
  const root = sampleBrand(), outside = temporary("outside"), out = join(root, "out");
  cpSync(stage, join(root, "visuals", "stage.gpx"));
  mkdirSync(out, { recursive: true });
  symlinkSync(outside, join(out, "climb"), "junction");
  await assert.rejects(gpx(join(root, "visuals", "stage.gpx"), { out, root, frames: 1 }), /is a link/);
  assert.deepEqual(readdirSync(outside), []);
  assert.equal(existsSync(join(out, "profile.png")), false);
});

const points = (from: number, to: number, lat = 48) => Array.from({ length: to - from }, (_, i) => `<trkpt lat="${lat}" lon="${17 + (from + i) * 0.001}"><ele>100</ele></trkpt>`).join("");

test("parts of a track that are apart are refused, parts that join are one", () => {
  assert.ok(track(`<trkseg>${points(0, 20)}</trkseg><trkseg>${points(20, 40)}</trkseg>`).length > 2);
  assert.throws(() => track(`<trkseg>${points(0, 20)}</trkseg><trkseg>${points(200, 220)}</trkseg>`), /gap/);
});

test("a road that goes past its end and back keeps its turn", () => {
  const spots = track(`<trkseg>${points(0, 40)}${Array.from({ length: 20 }, (_, i) => `<trkpt lat="48" lon="${17.039 - (i + 1) * 0.001}"><ele>100</ele></trkpt>`).join("")}</trkseg>`);
  const flat = plan(spots, 1), line = flat.line(spots);
  assert.equal(Math.max(...line.map((p) => p[0])), Math.max(...spots.map((p) => +flat.at(p)[0].toFixed(2))));
  assert.equal(line.length, 3);
});

test("a gap is found when the first point of a part cannot be read, and spaces around = are XML", () => {
  const spaced = (from: number, to: number) => points(from, to).replaceAll('lat="', 'lat = "').replaceAll('lon="', 'lon\n= "');
  assert.ok(track(`<trkseg>${spaced(0, 20)}</trkseg>`).length > 2);
  assert.throws(() => track(`<trkseg>${points(0, 20)}</trkseg><trkseg><trkpt lat="x" lon="y"/>${points(200, 220)}</trkseg>`), /gap/);
  assert.throws(() => track(`<trkseg>${points(0, 20)}</trkseg><trkseg>${spaced(200, 220)}</trkseg>`), /gap/);
});
