// Sends the files of a plan to their addresses. What arrived is written down beside the plan, so that a run that
// stopped goes on where it was. Every file is checked against its size and SHA-256 before anything is sent.
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { BrandError } from "../brand/problem.ts";
import { writable } from "../brand/paths.ts";
import { isMultipart, type MultipartFile, type PlanFile, type UploadPlan } from "./plan.ts";

export interface Sent { path: string; sha256: string; size: number; upload_id?: string; parts?: { number: number; etag: string }[] }
export interface Progress { path: string; sent: number; size: number }

interface Entry { done: boolean; upload_id?: string | undefined; part_size?: number | undefined; etags: Record<string, string> }
type State = Record<string, Entry>;

async function hash(file: string): Promise<string> {
  const sum = createHash("sha256");
  for await (const chunk of createReadStream(file)) sum.update(chunk as Buffer);
  return sum.digest("hex");
}

// One request, tried again when the network or the server fails. An address that is refused is not tried again.
async function send(url: string, method: "PUT" | "POST", body: Buffer | string, headers: Record<string, string> | undefined, name: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    try {
      const response = await fetch(url, { method, body: body as BodyInit, redirect: "error", ...(headers ? { headers } : {}), signal: AbortSignal.timeout(14 * 60_000) });
      if (response.ok) return response;
      const said = (await response.text()).slice(0, 200);
      if (response.status === 403) throw new BrandError(`${name}: the address was refused (403). It is valid for 15 minutes: ask the hub for new addresses and run the upload again. ${said}`);
      failure = `${response.status} ${said}`;
      if (response.status < 500 && response.status !== 429) throw new BrandError(`${name}: ${failure}`);
    } catch (error) {
      if (error instanceof BrandError) throw error;
      failure = ((error as Error).cause as Error | undefined)?.message ?? (error as Error).message;
    }
    if (attempt === 3) throw new BrandError(`${name}: ${failure}. Run the upload again, what arrived is not sent twice`);
    await sleep(attempt * 1000);
  }
}

const escape = (text: string) => text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);

async function parts(entry: MultipartFile, file: string, known: Entry, save: () => void, report: (sent: number) => void): Promise<void> {
  const count = Math.ceil(entry.size / entry.part_size), handle = await open(file, "r");
  try {
    for (const part of [...entry.parts].sort((a, b) => a.number - b.number)) {
      if (part.number > count) throw new BrandError(`${entry.path}: there is no part ${part.number} of ${count}`);
      if (known.etags[part.number]) continue;
      const offset = (part.number - 1) * entry.part_size, buffer = Buffer.alloc(Math.min(entry.part_size, entry.size - offset));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
      if (bytesRead !== buffer.length) throw new BrandError(`${entry.path} changed while it was sent`);
      const response = await send(part.url, "PUT", buffer, part.headers, `${entry.path}, part ${part.number}`);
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
  const answer = await (await send(entry.complete.url, "POST", body, entry.complete.headers, `${entry.path}, completion`)).text();
  // This call answers 200 also when it fails.
  if (answer.includes("<Error>")) throw new BrandError(`${entry.path}: the upload could not be completed: ${answer.slice(0, 200)}`);
}

// `locate` turns a path of the plan into a file that may be sent.
export async function upload(plan: UploadPlan, stateFile: string, locate: (path: string) => string, progress: (p: Progress) => void = () => {}): Promise<Sent[]> {
  const files: [PlanFile, string][] = plan.files.map((entry) => [entry, locate(entry.path)]);
  for (const [entry, file] of files) {
    if (!existsSync(file) || !statSync(file).isFile()) throw new BrandError(`${entry.path} is not there`);
    const { size } = statSync(file);
    if (size !== entry.size) throw new BrandError(`${entry.path} has ${size} bytes and the plan says ${entry.size}: ask the hub for new addresses for this file`);
    const found = await hash(file);
    if (found !== entry.sha256) throw new BrandError(`${entry.path} has the SHA-256 ${found} and the plan says ${entry.sha256}: it is not the file the plan was made for`);
  }
  const state: State = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, "utf8")) as State) : {};
  const save = () => {
    writeFileSync(writable(`${stateFile}.tmp`), JSON.stringify(state));
    renameSync(`${stateFile}.tmp`, stateFile);
  };
  const sent: Sent[] = [];
  for (const [entry, file] of files) {
    const multi = isMultipart(entry), report = (bytes: number) => progress({ path: entry.path, sent: bytes, size: entry.size });
    let known = state[entry.sha256];
    // Parts of another upload, or cut differently, are of no use.
    if (!known || (multi && !known.done && (known.upload_id !== entry.upload_id || known.part_size !== entry.part_size))) {
      known = state[entry.sha256] = { done: false, etags: {}, ...(multi ? { upload_id: entry.upload_id, part_size: entry.part_size } : {}) };
    }
    if (!known.done) {
      if (multi) await parts(entry, file, known, save, report);
      else await send(entry.url, "PUT", readFileSync(file), entry.headers, entry.path);
      known.done = true;
      save();
    }
    report(entry.size);
    const etags = Object.entries(known.etags).map(([number, etag]) => ({ number: Number(number), etag })).sort((a, b) => a.number - b.number);
    sent.push({ path: entry.path, sha256: entry.sha256, size: entry.size, ...(multi ? { upload_id: entry.upload_id, parts: etags } : {}) });
  }
  return sent;
}
