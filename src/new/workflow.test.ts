// The steps of the weekly update of a brand, run against a local origin and a GitHub API that only remembers.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { parse } from "yaml";
import { temporary } from "../testing/fixture.ts";
import { create } from "./new.ts";

const run = promisify(execFile);
interface Workflow { jobs: { update: { steps: { run?: string }[] } } }

test("the weekly update opens one pull request, also when its branch is there without one", { skip: process.platform === "win32", timeout: 60_000 }, async () => {
  const home = temporary("workflow"), bin = join(home, "bin"), origin = join(home, "origin.git"), repo = join(home, "brand");
  create({ slug: "sample", folder: repo });
  const git = (folder: string, ...args: string[]) => execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" });
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.org", "commit", "-qm", "brand");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  git(repo, "remote", "add", "origin", origin);
  git(repo, "push", "-q", "origin", "main");
  mkdirSync(bin);
  writeFileSync(join(bin, "npm"), "#!/bin/sh\necho 9.0.0\n", { mode: 0o755 });
  writeFileSync(join(bin, "npx"), '#!/bin/sh\n[ "$3" != update ] || echo "# newer" >> .codex/config.toml\n', { mode: 0o755 });

  const open: { head: string }[] = [], asked: string[] = [];
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      asked.push(`${request.method} ${request.url}`);
      if (request.method === "POST") open.push(JSON.parse(body) as { head: string });
      response.writeHead(request.method === "POST" ? 201 : 200).end(JSON.stringify(request.method === "POST" ? {} : open));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const workflow = parse(readFileSync(join(repo, ".github", "workflows", "update.yml"), "utf8")) as Workflow;
  const [bring = "", request = ""] = workflow.jobs.update.steps.flatMap((step) => step.run ?? []);
  const env = {
    PATH: [bin, process.env.PATH].join(delimiter), HOME: home, RUNNER_TEMP: home, GITHUB_OUTPUT: join(home, "output"), TOKEN: "t", VERSION: "9.0.0", RESULT: "passes",
    GITHUB_API_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}`, GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "someone/brand", GITHUB_REF_NAME: "main",
  };
  // Each run starts from a fresh checkout of main, as a job does.
  const job = async (name: string) => {
    const checkout = join(home, name);
    execFileSync("git", ["clone", "-q", origin, checkout]);
    for (const step of [bring, request]) await run("bash", ["-e", "-c", step], { cwd: checkout, env });
  };
  try {
    await job("first");
    assert.equal(open.length, 1);
    assert.equal(open[0]?.head, "brand-tools-9.0.0");
    await job("second");
    assert.equal(open.length, 1);
    open.length = 0;
    await job("third");
    assert.equal(open.length, 1);
    assert.ok(asked.includes("GET /repos/someone/brand/pulls?state=open&head=someone:brand-tools-9.0.0"), asked.join("\n"));
  } finally {
    server.close();
  }
});
