// Checks design/kit.yaml: color codes, files that exist, contrast, and that design.md names the same fonts and colors.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { inside } from "../brand/paths.ts";
import { BrandError, type Problem } from "../brand/problem.ts";
import { FILES, loadKit } from "../brand/repo.ts";
import { loadText, type Parsed, type Path } from "../brand/yaml.ts";
import type { Kit } from "../schemas/kit.ts";
import { contrast, opacity } from "./color.ts";

const code = /^#([0-9A-F]{6}|[0-9A-F]{8})$/;

// The values a person has still to decide.
export function undecided(value: unknown, path = ""): string[] {
  if (value === null) return [path];
  return value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => undecided(v, path ? `${path}.${k}` : k)) : [];
}

function files(root: string, kit: Parsed<Kit>): Problem[] {
  const { logo, imagery, ornament, mark, fonts } = kit.data, problems: Problem[] = [];
  const named: [Path, string | null | undefined][] = [
    [["logo", "on_light"], logo.on_light], [["logo", "on_dark"], logo.on_dark], [["imagery", "folder"], imagery?.folder],
    [["ornament", "file"], ornament?.kind === "waves" ? ornament.file : undefined], [["mark"], mark],
    ...Object.entries(fonts).flatMap(([family, font]) => Object.entries(font.files ?? {}).map(([weight, file]): [Path, string] => [["fonts", family, "files", weight], file])),
  ];
  // Paths of the kit count from its folder.
  for (const [path, file] of named) {
    if (!file) continue;
    try {
      if (!existsSync(inside(root, file, join(root, "design")))) problems.push(kit.problem(path, `${file} is not there`));
    } catch (error) {
      if (!(error instanceof BrandError)) throw error;
      problems.push(kit.problem(path, `${file} leads outside the brand`));
    }
  }
  return problems;
}

function colors(kit: Parsed<Kit>): { problems: Problem[]; open: string[] } {
  const problems: Problem[] = [], unmeasured = new Set<string>();
  const walk = (value: unknown, path: Path) => {
    if (typeof value === "string" && value.startsWith("#") && !code.test(value)) problems.push(kit.problem(path, `${path.join(".")} is ${value}, not a code like #0A1B2C`));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, [...path, Array.isArray(value) ? Number(k) : k]);
  };
  walk(kit.data.colors, ["colors"]);
  walk(kit.data.captions, ["captions"]);
  if (problems.length) return { problems, open: [] };
  const c = kit.data.colors, captions = kit.data.captions;
  const pairs: [string, Path, string | null, string | null, number][] = [
    ["text on background", ["colors", "text"], c.text, c.background, 4.5],
    ["text on accent", ["colors", "on_accent"], c.on_accent, c.accent, 4.5],
    ["dark text on dark background", ["colors", "dark", "text"], c.dark.text, c.dark.background, 4.5],
    ["captions on their background", ["captions", "color"], captions.color, captions.background, 4.5],
    ["caption highlight on its background", ["captions", "highlight"], captions.highlight, captions.background, 4.5],
  ];
  for (const [name, path, a, b, least] of pairs) {
    if (!a || !b) continue;
    // What a translucent ground shows depends on what lies behind it, such as footage, so no ratio holds.
    if (opacity(b) < 1) unmeasured.add(`${FILES.kit}: the contrast of ${name} depends on what lies behind it, because the ${path[0] === "captions" ? "captions.background" : "ground"} is translucent: look at it`);
    else if (contrast(a, b) < least) problems.push(kit.problem(path, `${name} has a contrast of ${contrast(a, b).toFixed(1)}, ${least} is needed`));
  }
  return { problems, open: [...unmeasured] };
}

const codes = (value: unknown): string[] => typeof value === "string" ? [value.toUpperCase()] : value && typeof value === "object" ? Object.values(value).flatMap(codes) : [];

// design.md explains the kit: a color code it names is one of the kit, and a line such as "Heading font: Inter" names the kit's family.
function design(root: string, kit: Kit): Problem[] {
  if (!existsSync(inside(root, FILES.design))) return [{ file: FILES.design, line: 1, message: "is missing: it explains the values of kit.yaml" }];
  const known = new Set(codes([kit.colors, kit.captions, kit.ornament, kit.scene]));
  return loadText(root, FILES.design).split("\n").flatMap((text, i) => {
    const at = (message: string): Problem => ({ file: FILES.design, line: i + 1, message });
    const found = [...text.matchAll(/#(?:[0-9a-f]{8}|[0-9a-f]{6})(?![0-9a-z])/gi)].filter(([hex]) => !known.has(hex.toUpperCase())).map(([hex]) => at(`${hex} is no color of kit.yaml`));
    const font = text.match(/^[\s*-]*(heading|body|accent) font\**\s*:\s*\**([^*(,.]+)/i);
    if (font) {
      const role = (font[1] as string).toLowerCase() as "heading" | "body" | "accent", named = (font[2] as string).trim(), family = kit.type[role]?.family;
      if (named !== family) found.push(at(`${role} font is ${named} here and ${family ?? "none"} in kit.yaml`));
    }
    return found;
  });
}

export function checkKit(root: string): { problems: Problem[]; open: string[] } {
  const kit = loadKit(root);
  const measured = colors(kit);
  return { problems: [...files(root, kit), ...measured.problems, ...design(root, kit.data)], open: [...undecided(kit.data).map((p) => `${FILES.kit}: ${p}`), ...measured.open] };
}
