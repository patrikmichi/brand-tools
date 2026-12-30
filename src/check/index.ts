// Everything `brand check` looks at.
import { existsSync } from "node:fs";
import { inside } from "../brand/paths.ts";
import type { Problem } from "../brand/problem.ts";
import { FILES, loadBrand, loadFormats } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { gpxSchema, newsSchema } from "../schemas/systems.ts";
import { checkSkills, RECORD } from "../update/skills.ts";
import { attempt } from "./attempt.ts";
import { checkKit } from "./kit.ts";
import { checkSamples, checkTakes, openSamples } from "./samples.ts";
import { checkStrategy } from "./strategy.ts";
import { checkVault } from "./vault.ts";

export interface Result { problems: Problem[]; open: string[] }

function systems(root: string): Problem[] {
  const brand = loadBrand(root);
  return ([["news", FILES.news, newsSchema], ["gpx", FILES.gpx, gpxSchema]] as const).flatMap(([name, file, schema]) => {
    if (existsSync(inside(root, file))) return attempt(file, () => (loadYaml(root, file, schema), []));
    return brand.data.systems.includes(name) ? [brand.problem(["systems"], `${name} is listed and ${file} is missing`)] : [];
  });
}

export function checkBrand(root: string): Result {
  let open: string[] = [];
  const kit = () => {
    const found = checkKit(root);
    open = found.open;
    return found.problems;
  };
  const samples = () => {
    open.push(...openSamples(root));
    return checkSamples(root);
  };
  const skills = () => {
    const found = checkSkills(root);
    open.push(...found.open);
    return found.problems;
  };
  const problems = [
    ...attempt(FILES.brand, () => (loadBrand(root), [])),
    ...attempt(FILES.formats, () => (loadFormats(root), [])),
    ...attempt(FILES.kit, kit),
    ...attempt(FILES.strategy, () => checkStrategy(root)),
    ...attempt(FILES.takes, () => checkTakes(root)),
    ...attempt(FILES.samples, samples),
    ...attempt(FILES.brand, () => systems(root)),
    ...attempt(RECORD, skills),
    // The drafts are held against the files above, so they wait until those can be read.
    ...attempt(FILES.writing, () => checkVault(root)),
  ];
  const unique = new Map(problems.map((p) => [`${p.file}:${p.line} ${p.message}`, p]));
  return { problems: [...unique.values()], open };
}
