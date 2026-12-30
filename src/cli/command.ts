// What a command of `brand` is: its help line and what it does. It returns the exit code.
import { findBrand } from "../brand/repo.ts";

export interface Command { usage: string; does: string; run: (args: string[]) => Promise<number> | number }

export const print = (line: string) => process.stdout.write(`${line}\n`);
export const warn = (line: string) => process.stderr.write(`${line}\n`);
export const brandRoot = (folder: string | undefined) => findBrand(folder ?? process.cwd());

export class UsageError extends Error {
  override name = "UsageError";
}
