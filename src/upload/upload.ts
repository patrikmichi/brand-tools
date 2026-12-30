// Sends the files of a plan to their addresses. What arrived is written down beside the plan, so that a run that
// stopped goes on where it was. Every file is checked against its size and SHA-256 before anything is sent.
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { open, type FileHandle } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { BrandError } from "../brand/problem.ts";
import { writable } from "../brand/paths.ts";
import { isMultipart, type MultipartFile, type UploadPlan } from "./plan.ts";

export interface Sent { path: string; sha256: string; size: number; upload_id?: string; parts?: { number: number; etag: string }[] }
export interface Progress { path: string; sent: number; size: number }

interface Entry { done: boolean; etags: Record<string, string> }
type State = Record<string, Entry>;

const digest = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const changed = (path: string) => new BrandError(`${path} changed while it was sent: run the upload again with a plan for the new file`);

// The SHA-256 of the whole file and of every part of it, all from one reading.
async function hashes(file: string, partSize: number): Promise<{ whole: string; parts: string[] }> {
  const whole = createHash("sha256"), parts: string[] = [];
  let part = createHash("sha256"), filled = 0;
  for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>) {
    whole.update(chunk);
    for (let at = 0; at < chunk.length;) {
      const piece = chunk.subarray(at, at + partSize - filled);
      part.update(piece);
      at += piece.length;
      filled += piece.length;
      if (filled === partSize) {
        parts.push(part.digest("hex"));
        part = createHash("sha256");
        filled = 0;
      }
    }
  }
  if (filled) parts.push(part.digest("hex"));
  return { whole: whole.digest("hex"), parts };
}

const block = 1024 * 1024; // of a single file, checked and sent one at a time

// The file in blocks, each held against its hash from the check before it leaves: no other bytes are ever sent,
// whatever happens to the file meanwhile.
async function* checked(file: string, path: string, size: number, digests: string[]): AsyncGenerator<Buffer> {
  const handle = await open(file, "r");
  try {
    for (let offset = 0; offset < size; offset += block) {
      yield await piece(handle, offset, Math.min(block, size - offset), digests[offset / block], path);
    }
  } finally {
    await handle.close();
  }
}

// `length` bytes from `offset`, only if they are the ones that were checked.
async function piece(handle: FileHandle, offset: number, length: number, wanted: string | undefined, path: string): Promise<Buffer> {
  const buffer = Buffer.alloc(length);
  for (let filled = 0; filled < length;) {
    const { bytesRead } = await handle.read(buffer, filled, length - filled, offset + filled);
    if (!bytesRead) break;
    filled += bytesRead;
  }
  if (digest(buffer) !== wanted) throw changed(path);
  return buffer;
}

// The signed headers as fetch combines them: a name written in two spellings keeps both values. The length is that of
// the checked bytes, so one that the plan names differently is refused and never sent.
function signed(headers: Record<string, string> | undefined, length: number, name: string): Headers {
  const sent = new Headers();
  for (const [key, value] of Object.entries(headers ?? {})) {
    if (key.toLowerCase() !== "content-length") sent.append(key, value);
    else if (value.trim() !== String(length)) throw new BrandError(`${name}: the plan says content-length ${value} and ${length} bytes are sent: ask the hub for new addresses`);
  }
  return sent;
}

// One request, tried again when the network or the server fails. An address that is refused is not tried again.
async function send(url: string, method: "PUT" | "POST", body: Buffer | string | (() => AsyncIterable<Buffer>), headers: Headers, name: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    try {
      // A stream is read anew for every attempt.
      const content = typeof body === "function" ? { body: body() as unknown as BodyInit, duplex: "half" } : { body: body as BodyInit };
      const response = await fetch(url, { method, ...content, redirect: "error", headers, signal: AbortSignal.timeout(14 * 60_000) });
      if (response.ok) return response;
      const said = (await response.text()).slice(0, 200);
      if (response.status === 403) throw new BrandError(`${name}: the address was refused (403). It is valid for 15 minutes: ask the hub for new addresses and run the upload again. ${said}`);
      failure = `${response.status} ${said}`;
      if (response.status < 500 && response.status !== 429) throw new BrandError(`${name}: ${failure}`);
    } catch (error) {
      if (error instanceof BrandError) throw error;
      if ((error as Error).cause instanceof BrandError) throw (error as Error).cause;
      failure = ((error as Error).cause as Error | undefined)?.message ?? (error as Error).message;
    }
    if (attempt === 3) throw new BrandError(`${name}: ${failure}. Run the upload again, what arrived is not sent twice`);
    await sleep(attempt * 1000);
  }
}

const escape = (text: string) => text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);

async function parts(entry: MultipartFile, file: string, digests: string[], known: Entry, save: () => void, report: (sent: number) => void): Promise<void> {
  const count = Math.ceil(entry.size / entry.part_size), handle = await open(file, "r");
  try {
    for (const part of [...entry.parts].sort((a, b) => a.number - b.number)) {
      if (part.number > count) throw new BrandError(`${entry.path}: there is no part ${part.number} of ${count}`);
      if (known.etags[part.number]) continue;
      const offset = (part.number - 1) * entry.part_size;
      const buffer = await piece(handle, offset, Math.min(entry.part_size, entry.size - offset), digests[part.number - 1], entry.path);
      const name = `${entry.path}, part ${part.number}`;
      const response = await send(part.url, "PUT", buffer, signed(part.headers, buffer.length, name), name);
      const etag = response.headers.get("etag");
      if (!etag) throw new BrandError(`${entry.path}: the storage gave no ETag for part ${part.number}`);
      known.etags[part.number] = etag;
      save();
      report(Math.min(entry.size, Object.keys(known.etags).length * entry.part_size));
    }
  } finally {
    await handle.close();
  }
  const missing = Array.from({ length: count }, (_, i) => i + 1).filter((n) => !known.etags[n]);
  if (missing.length) throw new BrandError(`${entry.path}: the plan has no address for part ${missing.join(", ")}: ask the hub for it`);
  if (!entry.complete) return;
  const body = `<CompleteMultipartUpload>${Array.from({ length: count }, (_, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>${escape(known.etags[i + 1] as string)}</ETag></Part>`).join("")}</CompleteMultipartUpload>`;
  const name = `${entry.path}, completion`;
  const answer = await (await send(entry.complete.url, "POST", body, signed(entry.complete.headers, Buffer.byteLength(body), name), name)).text();
  // This call answers 200 also when it fails.
  if (answer.includes("<Error>")) throw new BrandError(`${entry.path}: the upload could not be completed: ${answer.slice(0, 200)}`);
}

// `locate` turns a path of the plan into a file that may be sent.
export async function upload(plan: UploadPlan, stateFile: string, locate: (path: string) => string, progress: (p: Progress) => void = () => {}): Promise<Sent[]> {
  const files = plan.files.map((entry) => ({ entry, file: locate(entry.path), digests: [] as string[] }));
  for (const item of files) {
    const { entry, file } = item;
    if (!existsSync(file) || !statSync(file).isFile()) throw new BrandError(`${entry.path} is not there`);
    // S3 takes no more parts than this; each one is also hashed below.
    if (isMultipart(entry) && Math.ceil(entry.size / entry.part_size) > 10_000) throw new BrandError(`${entry.path}: a part_size of ${entry.part_size} makes more than 10,000 parts: ask the hub for larger ones`);
    const { size } = statSync(file);
    if (size !== entry.size) throw new BrandError(`${entry.path} has ${size} bytes and the plan says ${entry.size}: ask the hub for new addresses for this file`);
    // A wrong length of any address stops the run before the first byte leaves. The length of a completion is that of a
    // body made from what the storage answers, so a plan cannot name it.
    if (isMultipart(entry) && Object.keys(entry.complete?.headers ?? {}).some((key) => key.toLowerCase() === "content-length")) throw new BrandError(`${entry.path}: the completion may not name a content-length: ask the hub for new addresses`);
    if (!isMultipart(entry)) signed(entry.headers, size, entry.path);
    else for (const part of entry.parts) if (part.number <= Math.ceil(size / entry.part_size)) signed(part.headers, Math.min(entry.part_size, size - (part.number - 1) * entry.part_size), `${entry.path}, part ${part.number}`);
    const { whole: found, parts: digests } = await hashes(file, isMultipart(entry) ? entry.part_size : block);
    item.digests = digests;
    if (found !== entry.sha256) throw new BrandError(`${entry.path} has the SHA-256 ${found} and the plan says ${entry.sha256}: it is not the file the plan was made for`);
  }
  const state: State = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, "utf8")) as State) : {};
  const save = () => {
    writeFileSync(writable(`${stateFile}.tmp`), JSON.stringify(state));
    renameSync(`${stateFile}.tmp`, stateFile);
  };
  const sent: Sent[] = [];
  for (const { entry, file, digests } of files) {
    const multi = isMultipart(entry), report = (bytes: number) => progress({ path: entry.path, sent: bytes, size: entry.size });
    // What arrived is known by where it went: an upload and how it is cut, or an address without its signature,
    // which is new in every plan.
    const to = multi ? `${entry.upload_id} ${entry.part_size}` : new URL(entry.url).origin + new URL(entry.url).pathname;
    const known = (state[`${entry.sha256} ${to}`] ??= { done: false, etags: {} });
    if (!known.done) {
      if (multi) await parts(entry, file, digests, known, save, report);
      else {
        const headers = signed(entry.headers, entry.size, entry.path);
        // A body that is read as it goes has no length of its own.
        headers.set("content-length", String(entry.size));
        await send(entry.url, "PUT", () => checked(file, entry.path, entry.size, digests), headers, entry.path);
      }
      known.done = true;
      save();
    }
    report(entry.size);
    const etags = Object.entries(known.etags).map(([number, etag]) => ({ number: Number(number), etag })).sort((a, b) => a.number - b.number);
    sent.push({ path: entry.path, sha256: entry.sha256, size: entry.size, ...(multi ? { upload_id: entry.upload_id, parts: etags } : {}) });
  }
  return sent;
}
