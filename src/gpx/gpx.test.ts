import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PNG } from "pngjs";
import { renderPosts } from "../render/render.ts";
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
