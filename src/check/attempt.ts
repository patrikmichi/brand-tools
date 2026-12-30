// A file that cannot be read is a problem of the check, not the end of it.
import { BrandError, ProblemError, type Problem } from "../brand/problem.ts";

export function attempt(file: string, run: () => Problem[]): Problem[] {
  try {
    return run();
  } catch (error) {
    if (error instanceof ProblemError) return error.problems;
    if (error instanceof BrandError) return [{ file, line: 1, message: error.message }];
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      const missing = (error as NodeJS.ErrnoException).path;
      return [{ file, line: 1, message: `${missing ?? file} is missing` }];
    }
    throw error;
  }
}
