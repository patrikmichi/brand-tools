import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { change, sampleBrand } from "../testing/fixture.ts";
import { feed } from "./feed.ts";
import { news } from "./index.ts";
import { collect } from "./collect.ts";
import { stories, type Item } from "./stories.ts";

const now = new Date("2026-12-30T12:00:00Z");
const item = (title: string, source: string, hours = 5, first = false): Item => ({ title, source, first, link: `https://${source.toLowerCase()}.example/${encodeURIComponent(title)}`, date: new Date(now.getTime() - hours * 3_600_000) });

test("reads RSS and Atom", () => {
  assert.deepEqual(feed(`<item><title><![CDATA[A &amp; B]]></title><link>https://a.example/1</link><pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate></item>`)[0], { title: "A & B", link: "https://a.example/1", date: new Date("2026-12-29T10:00:00Z") });
  const atom = feed(`<entry><title type="html">C&#8217;s</title><link rel="self" href="https://a.example/x"/><link rel="alternate" href="https://a.example/2"/><updated>2026-12-29T10:00:00Z</updated></entry>`)[0];
  assert.deepEqual([atom?.title, atom?.link], ["C’s", "https://a.example/2"]);
  assert.equal(feed("<item><title>No date</title><link>https://a.example/3</link></item>").length, 0);
});
test("puts reports of one story together and the most reported first", () => {
  const list = stories([
    item("Village hall gets a new roof", "A"),
    item("Harbour bridge closes after cracked bearing inspection", "A"),
    item("Cracked bearing: harbour bridge shut following inspection", "B"),
    item("Council confirms harbour bridge bearing replacement", "Team", 6, true),
  ], now);
  assert.equal(list.length, 2);
  assert.equal(list[0]?.sources, 3);
  assert.equal(list[0]?.items[0]?.source, "Team");
});
test("does not count a forum that links to the article", () => {
  const article = item("Museum restores painted clock", "A");
  const list = stories([article, { ...article, title: "Old clock runs again", source: "Forum", note: "600 points" }], now);
  assert.equal(list.length, 1);
  assert.equal(list[0]?.sources, 1);
});
test("counts a source once and keeps different stories apart", () => {
  const list = stories([item("Carpenter wins guild medal for 2029", "A"), item("Carpenter wins rare guild medal for 2029", "A"), item("Weaver receives regional award", "B")], now);
  assert.equal(list.length, 2);
  assert.equal(list[0]?.sources, 1);
});

test("reads the sources of a brand and names the one that does not answer", async () => {
  const server = createServer((request, response) => {
    if (request.url !== "/feed.xml") return response.writeHead(500).end();
    response.end(`<item><title>A repair cafe opens</title><link>https://a.example/cafe</link><pubDate>${new Date().toUTCString()}</pubDate></item>`);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as { port: number };
  try {
    const root = sampleBrand();
    change(root, "systems/news.yaml", 'url: "https://news.example.org/feed.xml" }', `url: "http://127.0.0.1:${port}/feed.xml" }\n  - { name: Silent, kind: feed, url: "http://127.0.0.1:${port}/gone" }`);
    const found = await news(root);
    assert.deepEqual([found.reports, found.answered, found.sources, found.silent], [1, 1, 2, [{ name: "Silent", why: "500" }]]);
    assert.equal(found.stories[0]?.items[0]?.title, "A repair cafe opens");
  } finally {
    server.close();
  }
});

test("a word with accents is found as a whole word, and an empty answer is an answer", async () => {
  const bodies: Record<string, string> = {
    "/feed.xml": `<rss><channel><item><title>Zimná údržba bicykla</title><link>https://a.example/1</link><pubDate>${new Date().toUTCString()}</pubDate></item><item><title>Preúdržba</title><link>https://a.example/2</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`,
    "/quiet.xml": "<rss><channel></channel></rss>", "/hn": '{"hits":[]}', "/gh": '{"items":[]}', "/papers": "[]", "/page": "<html></html>", "/broken": '{"message":"no"}',
  };
  const server = createServer((request, response) => response.end(bodies[request.url ?? ""]));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const url = (path: string) => `http://127.0.0.1:${(server.address() as { port: number }).port}${path}`;
  try {
    const source = (kind: "feed" | "hackernews" | "github" | "papers", path: string) => ({ name: path, kind, url: url(path) });
    const since = new Date(Date.now() - 86_400_000);
    assert.deepEqual((await collect({ ...source("feed", "/feed.xml"), only: ["údržba"] }, since)).map((i) => i.link), ["https://a.example/1"]);
    for (const quiet of [source("feed", "/quiet.xml"), source("hackernews", "/hn"), source("github", "/gh"), source("papers", "/papers")]) assert.deepEqual(await collect(quiet, since), [], quiet.name);
    for (const wrong of [source("feed", "/page"), source("hackernews", "/broken"), source("github", "/broken"), source("papers", "/broken")]) await assert.rejects(collect(wrong, since), wrong.kind);
  } finally {
    server.close();
  }
});
