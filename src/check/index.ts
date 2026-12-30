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
import { openBrand, openDesign, openStrategy, openSystems } from "./open.ts";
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

// In the order a person would fill a brand in: who it is, what it says, how it looks, what it makes and uses.
export function checkBrand(root: string): Result {
  const open: string[] = [];
  // What a file that cannot be read leaves open is not known; its problem is named above.
  const opened = (file: string, find: (root: string) => string[]) => attempt(file, () => (open.push(...find(root)), []));
  const kit = () => {
    const found = checkKit(root);
    open.push(...found.open);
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
    ...opened(FILES.brand, openBrand),
    ...attempt(FILES.strategy, () => checkStrategy(root)),
    ...opened(FILES.strategy, openStrategy),
    ...attempt(FILES.kit, kit),
    ...opened(FILES.design, openDesign),
    ...attempt(FILES.formats, () => (loadFormats(root), [])),
    ...attempt(FILES.takes, () => checkTakes(root)),
    ...attempt(FILES.samples, samples),
    ...attempt(FILES.brand, () => systems(root)),
    ...opened(FILES.news, openSystems),
    ...attempt(RECORD, skills),
    // The drafts are held against the files above, so they wait until those can be read.
    ...attempt(FILES.writing, () => checkVault(root)),
  ];
  const unique = new Map(problems.map((p) => [`${p.file}:${p.line} ${p.message}`, p]));
  return { problems: [...unique.values()], open: [...new Set(open)] };
}
