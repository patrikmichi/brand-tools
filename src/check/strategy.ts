// Checks that the strategy, the plan and the writing rules fit together, and that the good examples keep the rules.
import { existsSync } from "node:fs";
import { inside } from "../brand/paths.ts";
import type { Problem } from "../brand/problem.ts";
import { FILES, loadPublishing, loadStrategy, loadWriting } from "../brand/repo.ts";
import { loadText, loadYaml, type Path } from "../brand/yaml.ts";
import { accountsSchema, calendarSchema, topicsSchema } from "../schemas/strategy.ts";
import { attempt } from "./attempt.ts";
import { checkDraft, type Rules } from "./draft.ts";

function plan(root: string, pillars: string[], guide: string): Problem[] {
  const publishing = loadPublishing(root), { week, event_days, months } = publishing.data, problems: Problem[] = [];
  const pillar = (path: Path, name: string, also: string[] = []) => {
    if (!pillars.includes(name) && !also.includes(name)) problems.push(publishing.problem(path, `${name} is no pillar of strategy.md: ${pillars.join(", ")}`));
  };
  week.forEach((slot, i) => {
    pillar(["week", i, "pillar"], slot.pillar, ["rotate", "month"]);
    if (slot.series && !guide.includes(slot.series)) problems.push(publishing.problem(["week", i, "series"], `writing.md says nothing about the series ${slot.series}`));
  });
  event_days?.forEach((day, i) => pillar(["event_days", i, "pillar"], day.pillar));
  for (const [month, name] of Object.entries(months ?? {})) pillar(["months", month], name);
  return problems;
}

// Sentences under "## Yes" show how the brand writes; they have to pass its own rules.
function examples(root: string, rules: Rules): Problem[] {
  return [FILES.writing, FILES.examples].flatMap((file) => {
    if (!existsSync(inside(root, file))) return [];
    const lines = loadText(root, file).split("\n"), found: Problem[] = [];
    const start = lines.findIndex((l) => /^## (Yes|Áno)/.test(l));
    for (let i = start + 1; start >= 0 && i < lines.length && !lines[i]?.startsWith("## "); i++) {
      const text = lines[i]?.match(/^> (.+)$/)?.[1];
      if (!text) continue;
      const { problems } = checkDraft({ title: "", pillar: rules.pillars[0] ?? "", format: "post", status: "draft", caption: text, slides: [{ template: "hook" }], sources: Array.from({ length: rules.writing.sources ?? 0 }, () => ({ what: "", url: "https://example.com" })) }, rules);
      found.push(...problems.filter((p) => !p.message.startsWith("the caption has")).map((p) => ({ file, line: i + 1, message: `the good example breaks the rules: ${p.message}` })));
    }
    return found;
  });
}

// Each file is looked at on its own, so that one that is not filled in hides nothing of the others.
export function checkStrategy(root: string): Problem[] {
  const pillars = () => loadStrategy(root).pillars.length ? [] : [{ file: FILES.strategy, line: 1, message: "has no pillar: each is a heading such as ### Name" }];
  const lists = ([[FILES.accounts, accountsSchema], [FILES.topics, topicsSchema], [FILES.calendar, calendarSchema]] as const).flatMap(([file, schema]) =>
    existsSync(inside(root, file)) ? attempt(file, () => (loadYaml(root, file, schema), [])) : [{ file, line: 1, message: "is missing" }]);
  return [
    ...attempt(FILES.strategy, pillars),
    ...lists,
    ...attempt(FILES.publishing, () => plan(root, loadStrategy(root).pillars, loadWriting(root).body)),
    ...attempt(FILES.writing, () => examples(root, { writing: loadWriting(root).data, pillars: loadStrategy(root).pillars, topics: [] })),
  ];
}
