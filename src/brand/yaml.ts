// Reads YAML and the frontmatter of notes, and keeps the line of every value, so that a problem can name it.
import { readFileSync } from "node:fs";
import { isMap, isScalar, LineCounter, parseDocument, type Document } from "yaml";
import type { z } from "zod";
import { inside, shown } from "./paths.ts";
import { ProblemError, type Problem } from "./problem.ts";

export type Path = (string | number)[];
export interface Parsed<T> {
  data: T;
  file: string;
  // The line of the value at `path`, or of the nearest value above it that is there.
  line: (path?: Path) => number;
  problem: (path: Path, message: string) => Problem;
}
export interface Note<T> extends Parsed<T> { body: string; bodyLine: number }

const where = (document: Document, counter: LineCounter, path: Path, offset: number) => {
  for (let depth = path.length; depth >= 0; depth--) {
    const step = path.slice(0, depth), parent = depth ? document.getIn(step.slice(0, -1), true) : undefined;
    // A key of a map stands on the line where its value starts or above it.
    const pair = isMap(parent) ? parent.items.find((p) => isScalar(p.key) && p.key.value === step.at(-1)) : undefined;
    const node = (pair?.key ?? (depth ? document.getIn(step, true) : document.contents)) as { range?: [number, number, number] } | null | undefined;
    if (node?.range) return counter.linePos(node.range[0]).line + offset;
  }
  return 1 + offset;
};

const label = (path: Path) => path.map((p) => (typeof p === "number" ? `[${p}]` : `.${p}`)).join("").replace(/^\./, "");

export function parseYaml<S extends z.ZodType>(text: string, schema: S, file: string, offset = 0): Parsed<z.infer<S>> {
  const counter = new LineCounter(), document = parseDocument(text, { lineCounter: counter, prettyErrors: false });
  if (document.errors.length) {
    throw new ProblemError(document.errors.map((e) => ({ file, line: counter.linePos(e.pos[0]).line + offset, message: `not valid YAML: ${e.message}` })));
  }
  const line = (path: Path = []) => where(document, counter, path, offset);
  const problem = (path: Path, message: string): Problem => ({ file, line: line(path), message });
  const result = schema.safeParse(document.toJS() ?? {});
  if (!result.success) {
    throw new ProblemError(result.error.issues.flatMap((issue) => {
      const path = issue.path as Path;
      if (issue.code === "unrecognized_keys") return issue.keys.map((key) => problem([...path, key], `${label([...path, key])} is not a field of this file`));
      return [problem(path, `${label(path) || "the file"}: ${issue.message}`)];
    }));
  }
  return { data: result.data, file, line, problem };
}

const read = (root: string, path: string) => readFileSync(inside(root, path), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");

export const loadYaml = <S extends z.ZodType>(root: string, path: string, schema: S) =>
  parseYaml(read(root, path), schema, shown(root, inside(root, path)));

export function parseNote<S extends z.ZodType>(text: string, schema: S, file: string): Note<z.infer<S>> {
  // The closing marker stands on a line of its own.
  const parts = text.match(/^---\n(?:([\s\S]*?)\n)?---(?:\n|$)([\s\S]*)$/);
  const head = parts?.[1] ?? "", body = parts?.[2] ?? text;
  const bodyLine = parts ? text.slice(0, text.length - body.length).split("\n").length : 1;
  return { ...parseYaml(head, schema, file, parts ? 1 : 0), body, bodyLine };
}

export const loadNote = <S extends z.ZodType>(root: string, path: string, schema: S) =>
  parseNote(read(root, path), schema, shown(root, inside(root, path)));

export const loadText = read;
