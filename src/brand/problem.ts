// One thing that is wrong, with the place a person has to open. `file` counts from the root of the brand.
export interface Problem { file: string; line: number; message: string }

export const format = ({ file, line, message }: Problem) => `${file}:${line} ${message}`;

export class BrandError extends Error {
  override name = "BrandError";
}

export class ProblemError extends BrandError {
  override name = "ProblemError";
  readonly problems: Problem[];
  constructor(problems: Problem[]) {
    super(problems.map(format).join("\n"));
    this.problems = problems;
  }
}
