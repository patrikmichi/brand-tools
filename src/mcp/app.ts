// The MCP server of a video program, for settings that several computers share: it starts the server of the program
// where that is installed, and otherwise answers with no tools, so that nothing fails or asks to be installed.
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { PassThrough, type Readable, type Writable } from "node:stream";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";

export const APPS = ["davinci_resolve", "aftereffects"] as const;
export type App = (typeof APPS)[number];

const resolve = "/Applications/DaVinci Resolve/DaVinci Resolve.app/Contents/Applications/ResolveMCP";

// Both programs are reached on a Mac only. Resolve brings its own server, which only the Studio edition has.
export function command(app: App, platform: NodeJS.Platform = process.platform, applications = () => readdirSync("/Applications"), has = existsSync): string[] | undefined {
  if (platform !== "darwin") return undefined;
  if (app === "davinci_resolve") return has(resolve) ? [resolve] : undefined;
  return applications().some((name) => name.startsWith("Adobe After Effects")) ? ["npx", "-y", "@patrikmichi/aftereffects-mcp"] : undefined;
}

// Passes the client through to the program. When that ends or fails before it says anything, as with a package that
// cannot be installed, there is no exit code, and `heard` holds what the client sent meanwhile.
function relay(found: string[], input: Readable, output: Writable, heard: Buffer[]): Promise<number | undefined> {
  const [program, ...args] = found as [string, ...string[]];
  return new Promise((done) => {
    const child = spawn(program, args, { stdio: ["pipe", "pipe", "inherit"] });
    let spoke = false, stopped = false;
    const forward = (chunk: Buffer) => {
      if (!spoke) heard.push(chunk);
      child.stdin.write(chunk);
    };
    const close = () => void child.stdin.end();
    const stop = (signal: NodeJS.Signals) => {
      stopped = true;
      child.kill(signal);
    };
    const end = (code: number) => {
      input.off("data", forward).off("end", close).pause();
      process.off("SIGINT", stop).off("SIGTERM", stop);
      done(spoke || stopped || input.readableEnded ? code : undefined);
    };
    child.stdin.on("error", () => {});
    child.stdout.once("data", () => {
      spoke = true;
      heard.length = 0;
    });
    child.stdout.pipe(output, { end: false });
    input.on("data", forward).once("end", close);
    process.on("SIGINT", stop).on("SIGTERM", stop);
    // A program that cannot be spawned gives both events; cleaning up twice would stop the input of what takes over.
    child.once("error", (error) => process.stderr.write(`${error.message}\n`)).once("close", (code) => end(code === null || code < 0 ? 1 : code));
  });
}

// Ends when the client closes its end.
export async function serveApp(app: App, found: string[] | null = command(app) ?? null, input: Readable = process.stdin, output: Writable = process.stdout): Promise<number> {
  const heard: Buffer[] = [];
  if (found) {
    const code = await relay(found, input, output, heard);
    if (code !== undefined) return code;
  }
  const replay = new PassThrough(), closed = new Promise<void>((done) => replay.once("end", done));
  for (const chunk of heard) replay.write(chunk);
  input.pipe(replay);
  const why = found ? `${app} could not be started, so there are no tools. The log of the client holds what it said.` : `${app} is not set up on this computer, so there are no tools.`;
  const server = serveStdio(() => new McpServer({ name: app, version: "0" }, { instructions: why }), { transport: new StdioServerTransport(replay, output) });
  await closed;
  await server.close();
  return 0;
}
