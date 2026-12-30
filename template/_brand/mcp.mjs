// Starts a version of the brand tools through npx, in the same way on macOS, Linux and Windows. Claude and Codex
// start this file with node. On Windows npx is a script, which only cmd starts.
import { spawn } from "node:child_process";

const [program, before] = process.platform === "win32" ? [process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", "npx"]] : ["npx", []];
// Without the variable cmd would take a file named npx from the folder of the brand.
const child = spawn(program, [...before, "-y", ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, NoDefaultCurrentDirectoryInExePath: "1" } });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  process.stderr.write(`npx could not be started, install Node.js from nodejs.org: ${error.message}\n`);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
