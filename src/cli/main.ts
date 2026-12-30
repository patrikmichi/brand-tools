#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { BrandError } from "../brand/problem.ts";
import { check } from "./check.ts";
import { print, UsageError, warn, type Command } from "./command.ts";
import { plan } from "./plan.ts";
import { preview } from "./preview.ts";
import { render } from "./render.ts";
import { brief, draft } from "./text.ts";
import { gpx, news } from "./systems.ts";
import { newBrand } from "./new.ts";
import { doctor, mcp, upload } from "./tools.ts";
import { update } from "./update.ts";
import { vault } from "./vault.ts";

const commands: Record<string, Command> = { new: newBrand, check, plan, brief, draft, vault, render, preview, news, gpx, doctor, upload, update, mcp };

const version = (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }).version;
const help = () => ["usage: brand <command>", "", ...Object.values(commands).map((c) => `  ${c.usage.padEnd(52)} ${c.does}`)].join("\n");

async function main([name, ...args]: string[]): Promise<number> {
  if (name === "--version" || name === "-v") return print(version), 0;
  const command = name ? commands[name] : undefined;
  if (!command) {
    const asked = name === undefined || name === "help" || name === "--help";
    (asked ? print : warn)(help());
    return asked ? 0 : 2;
  }
  try {
    return await command.run(args);
  } catch (error) {
    if (error instanceof UsageError || (error as NodeJS.ErrnoException).code?.startsWith("ERR_PARSE_ARGS")) {
      warn(`${(error as Error).message}\nusage: brand ${command.usage}`);
      return 2;
    }
    if (error instanceof BrandError || (error as NodeJS.ErrnoException).code === "ENOENT") return warn((error as Error).message), 1;
    throw error;
  }
}

// A reader such as `head` may stop before all is said; what it did not take is not an error.
for (const stream of [process.stdout, process.stderr]) {
  stream.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code !== "EPIPE") throw error;
  });
}
process.exitCode = await main(process.argv.slice(2));
