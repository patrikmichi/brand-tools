// The MCP server of a video program, for settings that several computers share: it starts the server of the program
// where that is installed, and elsewhere answers with no tools, so that nothing fails or asks to be installed.
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

export const APPS = ["davinci_resolve", "aftereffects"] as const;
export type App = (typeof APPS)[number];

const resolve = "/Applications/DaVinci Resolve/DaVinci Resolve.app/Contents/Applications/ResolveMCP";

// Both programs are reached on a Mac only. Resolve brings its own server, which only the Studio edition has.
export function command(app: App, platform: NodeJS.Platform = process.platform, applications = () => readdirSync("/Applications"), has = existsSync): string[] | undefined {
  if (platform !== "darwin") return undefined;
  if (app === "davinci_resolve") return has(resolve) ? [resolve] : undefined;
  return applications().some((name) => name.startsWith("Adobe After Effects")) ? ["npx", "-y", "@patrikmichi/aftereffects-mcp"] : undefined;
}

// Ends when the client closes its end.
export async function serveApp(app: App): Promise<number> {
  const found = command(app);
  if (found) {
    const [program, ...args] = found as [string, ...string[]], child = spawn(program, args, { stdio: "inherit" });
    for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
    return new Promise((done, failed) => child.once("error", failed).once("exit", (code) => done(code ?? 1)));
  }
  const server = serveStdio(() => new McpServer({ name: app, version: "0" }, { instructions: `${app} is not set up on this computer, so there are no tools.` }));
  await new Promise<void>((done) => process.stdin.once("end", done));
  await server.close();
  return 0;
}
