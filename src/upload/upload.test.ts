import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { sampleBrand, temporary } from "../testing/fixture.ts";
import { locator } from "./locate.ts";
import { planSchema, type UploadPlan } from "./plan.ts";
import { upload } from "./upload.ts";

const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const received = new Map<string, Buffer>(), requests: string[] = [];
let server: Server, base = "", failing = "", completed = "";

before(async () => {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const url = request.url ?? "", body = Buffer.concat(chunks);
      requests.push(url);
      if (url === failing) return request.socket.destroy();
      if (url === "/expired") return response.writeHead(403).end("Request has expired");
      if (url === "/complete") completed = body.toString("utf8");
      else received.set(url, body);
      response.writeHead(200, { etag: `"${sha(body).slice(0, 8)}"` }).end("<ok/>");
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => server.close());

const video = randomBytes(2500), picture = randomBytes(300);
function setup() {
  const folder = temporary("upload");
  writeFileSync(join(folder, "video.mp4"), video);
  writeFileSync(join(folder, "picture.png"), picture);
  const plan: UploadPlan = {
    version: 1,
    files: [
      { path: "picture.png", sha256: sha(picture), size: picture.length, url: `${base}/picture` },
      { path: "video.mp4", sha256: sha(video), size: video.length, upload_id: "u1", part_size: 1000, parts: [1, 2, 3].map((number) => ({ number, url: `${base}/part${number}` })), complete: { url: `${base}/complete` } },
    ],
  };
  writeFileSync(join(folder, "plan.json"), JSON.stringify(plan));
  return { folder, plan: planSchema.parse(plan), state: join(folder, "plan.json.state.json"), locate: locator(join(folder, "plan.json")) };
}

test("an upload that stopped in the middle goes on where it was", async () => {
  const { plan, state, locate } = setup();
  received.clear();
  requests.length = 0;
  failing = "/part2";
  await assert.rejects(upload(plan, state, locate), /video\.mp4, part 2.*Run the upload again/);
  assert.deepEqual([...received.keys()], ["/picture", "/part1"]);
  failing = "";
  requests.length = 0;
  const sent = await upload(plan, state, locate);
  assert.deepEqual(requests, ["/part2", "/part3", "/complete"]);
  assert.ok(Buffer.concat([1, 2, 3].map((n) => received.get(`/part${n}`) as Buffer)).equals(video));
  assert.equal(sent[1]?.parts?.length, 3);
  assert.match(completed, /<PartNumber>3<\/PartNumber><ETag>"[0-9a-f]{8}"<\/ETag>/);
  requests.length = 0;
  await upload(plan, state, locate);
  assert.deepEqual(requests, []);
});

test("a wrong hash or size is refused before anything is sent", async () => {
  const { plan, state, locate } = setup();
  requests.length = 0;
  const [first, second] = plan.files;
  assert.ok(first && second);
  await assert.rejects(upload({ version: 1, files: [first, { ...second, sha256: "0".repeat(64) }] }, state, locate), /SHA-256/);
  await assert.rejects(upload({ version: 1, files: [{ ...first, size: 1 }] }, state, locate), /bytes/);
  assert.deepEqual(requests, []);
});

test("an expired address says what to do", async () => {
  const { plan, state, locate } = setup(), [first] = plan.files;
  assert.ok(first && "url" in first);
  await assert.rejects(upload({ version: 1, files: [{ ...first, url: `${base}/expired` }] }, state, locate), /ask the hub for new addresses/);
});

test("only files of the brand and of the folders of local.yaml are sent, only over https", () => {
  const root = sampleBrand(), footage = temporary("footage"), other = temporary("other");
  mkdirSync(join(root, "out"), { recursive: true });
  writeFileSync(join(other, "secret"), "x");
  symlinkSync(other, join(root, "out", "link"), "junction");
  writeFileSync(join(root, "local.yaml"), `folders:\n  footage: ${JSON.stringify(footage)}\n`);
  const locate = locator(join(root, "out", "plan.json"));
  assert.ok(locate("out/a.png"));
  assert.ok(locate(join(footage, "clip.mp4")));
  for (const path of [join(other, "secret"), "../secret", "out/link/secret"]) assert.throws(() => locate(path), /leads outside/);
  const file = { path: "a", sha256: "0".repeat(64), size: 1 };
  assert.equal(planSchema.safeParse({ version: 1, files: [{ ...file, url: "http://example.org/a" }] }).success, false);
  assert.equal(planSchema.safeParse({ version: 1, files: [{ ...file, url: "https://example.org/a" }] }).success, true);
});

test("brand upload sends a plan and prints what arrived", async () => {
  const { folder } = setup();
  const { stdout } = await promisify(execFile)(process.execPath, [join(import.meta.dirname, "..", "cli", "main.ts"), "upload", join(folder, "plan.json")]);
  assert.equal((JSON.parse(stdout) as unknown[]).length, 2);
});
