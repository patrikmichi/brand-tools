// Checks visuals/: formats, sample posts, the rules of brushed lines and the sample speech of the reels.
import { existsSync } from "node:fs";
import { z } from "zod";
import { inside } from "../brand/paths.ts";
import { ProblemError, type Problem } from "../brand/problem.ts";
import { FILES, loadFormats } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { templateFiles } from "../render/own.ts";
import { postsSchema, reelsSchema } from "../schemas/samples.ts";
import { commonProblems, fieldProblems } from "../schemas/slides.ts";
import { countWords } from "./draft.ts";
import { weak } from "./words.ts";

const takesSchema = z.strictObject({ takes: z.array(z.string().min(1)) });

// The slides the own template draws, as templates.yaml says: it may give a shared name fields of its own. Without
// template code there is no such slide. With code and no readable list it is not known, because the code is not run here.
function takes(root: string): string[] | undefined {
  if (!templateFiles(root).some((f) => /\/templates\.(ts|mjs|js)$/.test(f))) return [];
  if (!existsSync(inside(root, FILES.takes))) return undefined;
  try {
    return loadYaml(root, FILES.takes, takesSchema).data.takes;
  } catch (error) {
    if (error instanceof ProblemError) return undefined;
    throw error;
  }
}

// What is wrong with templates.yaml itself; `takes` goes on without it, so that the other checks run.
export function checkTakes(root: string): Problem[] {
  if (existsSync(inside(root, FILES.takes))) loadYaml(root, FILES.takes, takesSchema);
  return [];
}

export const openSamples = (root: string): string[] =>
  takes(root) || existsSync(inside(root, FILES.takes)) ? [] : [`${FILES.takes}: not there, so the fields of shared templates are not checked. Name the slides the own template draws under takes`];

// What is wrong with a slide.
export function slideChecker(root: string): (slide: Record<string, unknown>) => string[] {
  const own = takes(root);
  return (slide) => [...commonProblems(slide), ...(!own || own.includes(String(slide.template)) ? [] : fieldProblems(slide))];
}

function posts(root: string): Problem[] {
  const formats = loadFormats(root);
  if (!existsSync(inside(root, FILES.samples))) return [{ file: FILES.samples, line: 1, message: "is missing" }];
  const samples = loadYaml(root, FILES.samples, postsSchema), problems: Problem[] = [], wrong = slideChecker(root);
  let slides = 0, brushed = 0;
  samples.data.forEach((post, i) => {
    if (!formats[post.format]) problems.push(samples.problem([i, "format"], `${post.format} is no format of formats.yaml: ${Object.keys(formats).join(", ")}`));
    post.slides.forEach((slide, n) => {
      const lines = JSON.stringify(slide).match(/~[^~"]+~/g)?.length ?? 0;
      slides++;
      // In YAML a comma ends an unquoted text inside braces and the rest becomes an empty field.
      const empty = Object.entries(slide).filter(([, value]) => value === null);
      for (const [key] of empty) problems.push(samples.problem([i, "slides", n], `put the text before "${key}" in quotes, it has a comma`));
      // With a text cut off at a comma the other fields say nothing yet.
      if (!empty.length) for (const message of wrong(slide)) problems.push(samples.problem([i, "slides", n], message));
      if (lines) brushed++;
      if (lines > 1) problems.push(samples.problem([i, "slides", n], "two brushed lines on one slide, one is the most"));
    });
  });
  if (brushed > slides / 3) problems.push(samples.problem([], "brushed lines on more than a third of the slides"));
  return problems;
}

function reels(root: string): Problem[] {
  if (!existsSync(inside(root, FILES.reels))) return [];
  const file = loadYaml(root, FILES.reels, reelsSchema), { speech, depth } = file.data, problems: Problem[] = [];
  const plain = speech.line.split(" ").map((w) => w.replace(/[.,!?]/g, "")), at = plain.indexOf(speech.key);
  if (at < 0) problems.push(file.problem(["speech", "key"], `the key word ${speech.key} is not in the line of speech`));
  else if (at > 4 || plain.length - at - 1 > 4) problems.push(file.problem(["speech", "line"], "more than four words above or below the key word, make it a subtitle"));
  if (weak(speech.key)) problems.push(file.problem(["speech", "key"], `${speech.key} carries no meaning and cannot be the key word`));
  if (countWords(depth.setup).length > 4) problems.push(file.problem(["depth", "setup"], "more than four words above the large words of depth"));
  return problems;
}

export const checkSamples = (root: string) => [...posts(root), ...reels(root)];
