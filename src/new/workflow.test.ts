// The steps of the weekly update of a brand, run against a local origin and a GitHub API that only remembers.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { parse } from "yaml";
import { temporary } from "../testing/fixture.ts";
import { create } from "./new.ts";

const run = promisify(execFile);
interface Workflow { jobs: { update: { steps: { run?: string }[] } } }

interface Pull { head: string; body: string; state: string }

// A brand with its origin, and the two steps of the workflow, run with the version 9.0.0 to be had. `check` passes on
// every checkout without a file named broken. The API remembers pull requests, and fails as often as `failures` says.
async function weekly() {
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
  writeFileSync(join(bin, "npx"), `#!/bin/sh
[ -z "$TOKEN" ] || : > "${home}/leaked"
case "$3" in update) echo "# newer" >> .codex/config.toml ;; check) [ ! -f broken ] ;; esac
`, { mode: 0o755 });

  const pulls: Pull[] = [], asked: string[] = [], api = { failures: 0 };
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      asked.push(`${request.method} ${request.url}`);
      const answer = (status: number, value: unknown) => response.writeHead(status).end(JSON.stringify(value));
      if (request.method === "GET") {
        const state = new URL(request.url ?? "", "http://api").searchParams.get("state");
        return answer(200, pulls.filter((pull) => state === "all" || pull.state === state));
      }
      if (api.failures-- > 0) return answer(500, {});
      pulls.push({ ...(JSON.parse(body) as Pull), state: "open" });
      answer(201, {});
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const workflow = parse(readFileSync(join(repo, ".github", "workflows", "update.yml"), "utf8")) as Workflow;
  const [bring = "", request = ""] = workflow.jobs.update.steps.flatMap((step) => step.run ?? []);
  const env: NodeJS.ProcessEnv = {
    PATH: [bin, process.env.PATH].join(delimiter), HOME: home, RUNNER_TEMP: home, GITHUB_OUTPUT: join(home, "output"), VERSION: "9.0.0",
    GITHUB_API_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}`, GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "someone/brand", GITHUB_REF_NAME: "main",
  };
  // Each run starts from a fresh checkout of main and an empty temporary folder, as a job does. Only the second step
  // has the token, and takes the result of the first.
  const job = async (name: string) => {
    const checkout = join(home, name), temp = join(home, `${name}-temp`), output = join(temp, "output");
    execFileSync("git", ["clone", "-q", origin, checkout]);
    mkdirSync(temp);
    const own = { ...env, RUNNER_TEMP: temp, GITHUB_OUTPUT: output };
    await run("bash", ["-e", "-c", bring], { cwd: checkout, env: own });
    const result = readFileSync(output, "utf8").match(/^result=(.*)$/m)?.[1];
    await run("bash", ["-e", "-c", request], { cwd: checkout, env: { ...own, TOKEN: "t", RESULT: result } });
  };
  const main = (file: string) => {
    writeFileSync(join(repo, file), "x\n");
    git(repo, "add", file);
    git(repo, "-c", "user.name=t", "-c", "user.email=t@example.org", "commit", "-qm", file);
    git(repo, "push", "-q", "origin", "main");
  };
  return { home, pulls, asked, api, job, main, close: () => server.close() };
}

const skip = { skip: process.platform === "win32", timeout: 60_000 };

test("the weekly update opens one pull request, and leaves one that a person closed", skip, async () => {
  const { home, pulls, asked, job, close } = await weekly();
  try {
    await job("first");
    assert.deepEqual(pulls.map((p) => p.head), ["brand-tools-9.0.0"]);
    assert.match(pulls[0]?.body ?? "", /`brand check` passes/);
    await job("second");
    assert.equal(pulls.length, 1);
    (pulls[0] as Pull).state = "closed";
    await job("third");
    assert.equal(pulls.length, 1);
    assert.ok(asked.includes("GET /repos/someone/brand/pulls?state=all&head=someone:brand-tools-9.0.0&base=main"), asked.join("\n"));
    assert.ok(!existsSync(join(home, "leaked")), "the package must not see the token");
  } finally {
    close();
  }
});

test("a pull request opened later says the result of the commit that is in it", skip, async () => {
  const { pulls, api, job, main, close } = await weekly();
  try {
    api.failures = 1;
    await assert.rejects(job("first"), /500/);
    assert.equal(pulls.length, 0);
    // The default branch moves on, and the update no longer passes there. The branch is still the one that passed.
    main("broken");
    await job("second");
    assert.deepEqual(pulls.map((p) => p.head), ["brand-tools-9.0.0"]);
    assert.match(pulls[0]?.body ?? "", /`brand check` passes/);
  } finally {
    close();
  }
});
