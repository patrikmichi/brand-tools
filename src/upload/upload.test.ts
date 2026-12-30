import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { sampleBrand, temporary } from "../testing/fixture.ts";
import { locator } from "./locate.ts";
import { planSchema, type UploadPlan } from "./plan.ts";
import { upload } from "./upload.ts";

const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const received = new Map<string, Buffer>(), requests: string[] = [], sentHeaders = new Map<string, IncomingHttpHeaders>();
let server: Server, base = "", failing = "", completed = "";

before(async () => {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const url = request.url ?? "", body = Buffer.concat(chunks);
      requests.push(url);
      sentHeaders.set(url, request.headers);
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

const video = randomBytes(2500), picture = randomBytes(300), picture_bytes = picture;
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

test("the same bytes for two destinations are sent to each, and a new address of one is not", async () => {
  const { plan, state, locate } = setup(), [first] = plan.files;
  assert.ok(first && "url" in first);
  const both: UploadPlan = { version: 1, files: [{ ...first, url: `${base}/one?signature=a` }, { ...first, url: `${base}/two?signature=a` }] };
  requests.length = 0;
  await upload(both, state, locate);
  assert.deepEqual(requests, ["/one?signature=a", "/two?signature=a"]);
  requests.length = 0;
  await upload({ version: 1, files: [{ ...first, url: `${base}/one?signature=b` }] }, state, locate);
  assert.deepEqual(requests, []);
});

test("a multipart upload with a new id is sent again", async () => {
  const { plan, state, locate } = setup(), video = plan.files[1];
  assert.ok(video && "parts" in video);
  await upload({ version: 1, files: [video] }, state, locate);
  requests.length = 0;
  await upload({ version: 1, files: [{ ...video, upload_id: "u2" }] }, state, locate);
  assert.equal(requests.length, 4);
});

test("when only the completion is left, a plan needs no part addresses", async () => {
  const { plan, state, locate } = setup(), video = plan.files[1];
  assert.ok(video && "parts" in video && video.complete);
  failing = "/complete";
  await assert.rejects(upload({ version: 1, files: [video] }, state, locate), /completion/);
  failing = "";
  requests.length = 0;
  await upload(planSchema.parse({ version: 1, files: [{ ...video, parts: [] }] }), state, locate);
  assert.deepEqual(requests, ["/complete"]);
});

test("a file that changes after it was checked is not sent as the checked one", async () => {
  const { folder, plan, state, locate } = setup(), [picture, clip] = plan.files;
  assert.ok(picture && "url" in picture && clip);
  const change = (name: string, size: number) => () => writeFileSync(join(folder, name), randomBytes(size));
  received.clear();
  await assert.rejects(upload({ version: 1, files: [picture, clip] }, state, locate, change("video.mp4", 2500)), /changed/);
  assert.deepEqual([...received.keys()], ["/picture"]);
  const second = setup(), one = second.plan.files[0];
  assert.ok(one && "url" in one);
  writeFileSync(join(second.folder, "other.png"), picture_bytes);
  received.clear();
  const two: UploadPlan = { version: 1, files: [one, { ...one, path: "other.png", url: `${base}/other` }] };
  await assert.rejects(upload(two, second.state, second.locate, () => writeFileSync(join(second.folder, "other.png"), randomBytes(300))), /changed/);
  assert.equal(received.has("/other"), false);
});

test("a malformed address is a problem of the plan and is not repeated", () => {
  const file = { path: "a", sha256: "0".repeat(64), size: 1 };
  const result = planSchema.safeParse({ version: 1, files: [{ ...file, url: "not an address?secret=1" }] });
  assert.equal(result.success, false);
  assert.ok(!JSON.stringify(result.error?.issues).includes("secret"));
});

test("a file replaced after the check never arrives complete with other bytes", async () => {
  const original = randomBytes(3 * 1024 * 1024 + 17), small = randomBytes(64 * 1024);
  // The end of the file alone differs: all before it may be on its way already.
  const tail = Buffer.concat([original.subarray(0, -17), randomBytes(17)]);
  for (const [name, first, other] of [
    ["larger", small, randomBytes(small.length * 2)], ["same size", small, randomBytes(small.length)], ["smaller", small, randomBytes(small.length / 2)],
    ["larger, long file", original, randomBytes(original.length + 100)], ["other end", original, tail],
  ] as const) {
    for (const multi of [false, true]) {
      const folder = temporary("replaced"), file = join(folder, "clip.mp4"), part = Math.ceil(first.length / 2);
      writeFileSync(join(folder, "first.png"), picture);
      writeFileSync(file, first);
      const meta = { path: "clip.mp4", sha256: sha(first), size: first.length };
      const clip = multi ? { ...meta, upload_id: "u", part_size: part, parts: [1, 2].map((number) => ({ number, url: `${base}/replaced${number}` })), complete: { url: `${base}/complete` } } : { ...meta, url: `${base}/replaced` };
      received.clear();
      completed = "";
      const plan: UploadPlan = { version: 1, files: [{ path: "first.png", sha256: sha(picture), size: picture.length, url: `${base}/picture` }, clip] };
      await assert.rejects(upload(plan, join(folder, "state.json"), (path) => join(folder, path), () => writeFileSync(file, other)), /changed/, `${name}, ${multi ? "parts" : "single"}`);
      for (const [url, body] of received) {
        if (url === "/picture") continue;
        const wanted = url === "/replaced" ? first : first.subarray(url.endsWith("1") ? 0 : part, url.endsWith("1") ? part : first.length);
        assert.ok(body.equals(wanted), `${name}: ${url} arrived with other bytes`);
      }
      assert.equal(completed, "");
    }
  }
});

test("a signed Content-Length in any spelling is sent once", async () => {
  const { plan, state, locate } = setup(), [first] = plan.files;
  assert.ok(first && "url" in first);
  received.clear();
  await upload({ version: 1, files: [{ ...first, headers: { "Content-Length": String(picture.length) } }] }, state, locate);
  assert.ok(received.get("/picture")?.equals(picture));
});

test("more than 10,000 parts are refused before anything is read or sent", async () => {
  const { folder, plan, state, locate } = setup(), video = plan.files[1];
  assert.ok(video && "parts" in video);
  writeFileSync(join(folder, "many.bin"), Buffer.alloc(20_000));
  requests.length = 0;
  // The hash is wrong: it is never computed.
  await assert.rejects(upload({ version: 1, files: [{ ...video, path: "many.bin", size: 20_000, part_size: 1 }] }, state, locate), /10,000 parts/);
  assert.deepEqual(requests, []);
});

test("a length header that differs from the file is refused before anything is sent", async () => {
  const { plan, state, locate } = setup(), [first, second] = plan.files;
  assert.ok(first && "url" in first && second && "parts" in second);
  requests.length = 0;
  for (const name of ["Content-Length", "content-length"]) {
    await assert.rejects(upload({ version: 1, files: [{ ...first, headers: { [name]: String(picture.length + 1) } }] }, state, locate), /content-length/);
  }
  const parts = second.parts.map((p) => ({ ...p, headers: { "Content-Length": "999" } }));
  await assert.rejects(upload({ version: 1, files: [first, { ...second, parts }] }, state, locate), /content-length/);
  assert.deepEqual(requests, []);
});

test("a length header that agrees is sent once, and a header written with two spellings keeps both values", async () => {
  const { plan, state, locate } = setup(), [first, second] = plan.files;
  assert.ok(first && "url" in first && second && "parts" in second);
  const length = String(picture.length);
  const headers = { "Content-Length": length, "content-length": length, "X-Meta": "a", "x-meta": "b" };
  const parts = second.parts.map((p) => ({ ...p, headers: { "Content-Length": String(p.number === 3 ? 500 : 1000) } }));
  await upload({ version: 1, files: [{ ...first, headers }, { ...second, parts }] }, state, locate);
  assert.equal(sentHeaders.get("/picture")?.["content-length"], length);
  assert.equal(sentHeaders.get("/picture")?.["x-meta"], "a, b");
  assert.equal(sentHeaders.get("/part3")?.["content-length"], "500");
});

test("a length header for the completion is refused before the first part is sent", async () => {
  const { plan, state, locate } = setup(), [, second] = plan.files;
  assert.ok(second && "parts" in second && second.complete);
  requests.length = 0;
  await assert.rejects(upload({ version: 1, files: [{ ...second, complete: { ...second.complete, headers: { "Content-Length": "10" } } }] }, state, locate), /content-length/);
  assert.deepEqual(requests, []);
});
