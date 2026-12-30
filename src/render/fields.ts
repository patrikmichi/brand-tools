// For built-in markup: it reads only fields that are there and are what it takes them for.
import { BrandError } from "../brand/problem.ts";
import { fieldProblems } from "../schemas/slides.ts";

export function fields(slide: object): void {
  const wrong = fieldProblems(slide as Record<string, unknown>);
  if (wrong.length) throw new BrandError(wrong.join(", "));
}
