// Starts the MCP servers of a new brand as a client without a shell does, with exactly the command and arguments of
// .mcp.json and .codex/config.toml, and asks each to answer. The package comes from a tarball of this checkout, so that
// the pinned version need not be published. Each is started in the folder of the brand and in one inside it, as a
// person may open a client in either. Run it after the build.
import { execSync, spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

interface Server { command?: string; args?: string[] }

const root = join(import.meta.dirname, ".."), work = mkdtempSync(join(tmpdir(), "brand-start-")), brand = join(work, "brand");
// npm is a script on Windows, which only a shell starts.
const npm = (args: string, cwd: string) => execSync(`npm ${args} --loglevel=error`, { cwd, stdio: ["ignore", "ignore", "inherit"] });

function settings(): [string, string, Server][] {
  const claude = (JSON.parse(readFileSync(join(brand, ".mcp.json"), "utf8")) as { mcpServers: Record<string, Server> }).mcpServers;
  const codex = readFileSync(join(brand, ".codex", "config.toml"), "utf8").split(/^\[mcp_servers\./m).slice(1).map((part): [string, Server] => {
    const command = part.match(/^command = (".*")$/m)?.[1], args = part.match(/^args = (\[.*\])$/m)?.[1];
    return [part.slice(0, part.indexOf("]")), command && args ? { command: JSON.parse(command) as string, args: JSON.parse(args) as string[] } : {}];
  });
  return [...Object.entries(claude).map(([name, server]): [string, string, Server] => ["Claude", name, server]), ...codex.map(([name, server]): [string, string, Server] => ["Codex", name, server])];
}

function greet({ command = "", args = [] }: Server, cwd: string): Promise<string> {
  return new Promise((done, failed) => {
    const child = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", errors = "", answer = "";
    const late = setTimeout(() => {
      child.kill();
      failed(new Error(`no answer in two minutes\n${errors}`));
    }, 120_000);
    child.stderr.on("data", (chunk) => (errors += chunk));
    child.stdout.on("data", (chunk) => {
      out += chunk;
      if (answer || !out.includes("\n")) return;
      answer = out.slice(0, out.indexOf("\n"));
      child.stdin.end();
    });
    child.once("error", failed).once("close", (code) => {
      clearTimeout(late);
      const name = answer && (JSON.parse(answer) as { result?: { serverInfo?: { name?: string } } }).result?.serverInfo?.name;
      if (name) done(name);
      else failed(new Error(`ended with ${code} without an answer\n${errors}`));
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "start-servers", version: "1" } } })}\n`);
  });
}

try {
  execSync(`node "${join(root, "dist", "cli", "main.js")}" new brand --out "${brand}"`, { stdio: ["ignore", "ignore", "inherit"] });
  npm(`pack --ignore-scripts --pack-destination "${work}"`, root);
  const tarball = readdirSync(work).find((name) => name.endsWith(".tgz")) as string;
  // npx takes a package of the folder it runs in when the version is the one asked for.
  npm(`install --no-save --ignore-scripts --no-audit --no-fund "${join(work, tarball)}"`, brand);
  const servers = settings().filter(([, , server]) => server.command);
  if (servers.length !== 6) throw new Error(`three servers for each client were expected, found ${servers.length}`);
  for (const [client, name, server] of servers) for (const folder of [".", "strategy"]) {
    const answered = await greet(server, join(brand, folder)).catch((error: Error) => {
      throw new Error(`${client}, ${name}, in ${folder}: ${server.command} ${server.args?.join(" ")}: ${error.message}`);
    });
    process.stdout.write(`${client}, ${name}, in ${folder}: ${answered} answered\n`);
  }
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
