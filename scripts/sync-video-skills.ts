// Copies the playbooks for DaVinci Resolve and After Effects into skills/video/, where they become files of the video skill.
//   node scripts/sync-video-skills.ts <agent-os checkout> [--forbid word]...
// The source is written for another setup, so passages about it are replaced below. A passage that is no longer found stops
// the script: somebody has to read the new text before it is published. --forbid names further words that may not appear.
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isSkillName } from "../src/update/skills.ts";

export const HUBS = ["davinci", "aftereffects"] as const;
export type Files = Map<string, string>;
type Change = [find: string, replace: string];

const guide = (path: string) => path.replace(/SKILL\.md$/, "guide.md");
const ROOT = "${CLAUDE_PLUGIN_ROOT}/skills/";

export const CHANGES: Record<string, Change[]> = {
  "davinci/SKILL.md": [
    ["# DaVinci hub", "# DaVinci Resolve"],
    ["`/davinci <playbook> <what to do>` works in the project that is open in DaVinci Resolve Studio on this machine", "Work happens in the project that is open in DaVinci Resolve Studio on this computer"],
    ["Work the owner steers shot by shot stays in this session. A bounded job with a clear result, above all one that looks at many frames, goes to the `video-editor` agent with the Agent tool: name the playbook, the project, the timeline and the result wanted. One session or agent", "One conversation"],
    ["because all of them share the open project", "because all share the open project"],
    ["Motion graphics and composites in After Effects are `/aftereffects`. Scripts, storyboards, Remotion, HyperFrames and brand grade presets are `/content video`.", `Motion graphics and composites in After Effects: \`${ROOT}aftereffects/SKILL.md\`.`],
    ['say so and point to "DaVinci Resolve" in `agent-os/host/INSTALL.md`', "say so. `brand doctor` tells whether Resolve is installed, not whether it is connected: for that, look for the server `davinci_resolve` in `.mcp.json` (Claude) or `.codex/config.toml` (Codex), and restart the client after a change"],
  ],
  "davinci/playbooks/color.md": [
    ["A brand look is a preset of `${CLAUDE_PLUGIN_ROOT}/skills/content/references/colour-grading/index.md`, a saved", "The look of the brand is `look` in `design/kit.yaml`, a saved"],
  ],
  "davinci/playbooks/deliver.md": [
    ["Platform limits are in `${CLAUDE_PLUGIN_ROOT}/skills/content/references/delivery-bundling/index.md`.", "Look up the platform's limits of today, they change."],
    ["are not part of agent-os: when they are missing", "are programs of their own: when they are missing"],
  ],
  "davinci/playbooks/fusion.md": [["come from the brand files that `/content video` names", "come from `design/kit.yaml`"]],
  "davinci/playbooks/production.md": [
    ["| Script and shot plan, if there is none | `/content video` |", "| Script and shot plan, if there is none | the `write` skill |"],
    ["title and description per platform from `/content copy`", "title and description per platform from the agreed draft"],
  ],
  "davinci/references/computer-use/index.md": [
    ["\n- The `video-editor` agent has none: it returns such a step as open, and the session that called it does the step.", ""],
  ],
  "davinci/references/frame-review/index.md": [
    ["Write stills to `~/.cache/agent-sandbox/resolve/<project>/`, with the home folder written out in full.", "Write stills to `out/frames/<project>/` in the folder of the brand, given as an absolute path."],
    ["Open the image with Read.", "Open the image."],
  ],
  "davinci/references/resolve-mcp/index.md": [
    ["agent-os keeps them from agents. If a job seems to need one, tell the owner what and why.", "Do not use them. If a job seems to need one, tell the owner what and why."],
  ],
  "aftereffects/SKILL.md": [
    ["# After Effects hub", "# After Effects"],
    ["`/aftereffects <playbook> <what to do>` works in Adobe After Effects on this machine through agent-os's own MCP server", "Work happens in Adobe After Effects on this computer through its MCP server"],
    ["is `/davinci fusion`; graphics made of code are `/content video`.", `is \`${ROOT}davinci/playbooks/fusion.md\`.`],
    ["A bounded job with a clear result goes to the `video-editor` agent with the Agent tool: name the playbook, the project and the result wanted. One session or agent works", "One conversation works"],
    ['say so and point to "After Effects" in `agent-os/host/INSTALL.md`', "say so. `brand doctor` tells whether After Effects is installed, not whether it is connected: for that, look for the server `aftereffects` in `.mcp.json` (Claude) or `.codex/config.toml` (Codex), and restart the client after a change"],
  ],
  "aftereffects/playbooks/motion.md": [["come from the brand files that `/content video` names", "come from `design/kit.yaml`"]],
  "aftereffects/playbooks/render.md": [
    ["what the platform asks for (`${CLAUDE_PLUGIN_ROOT}/skills/content/references/delivery-bundling/index.md`)", "what the platform asks for today; look it up"],
  ],
  "aftereffects/references/operations/index.md": [["agent-os's server (`agent-os/mcps/aftereffects-mcp`)", "The server"]],
};

// What belongs to the setup the source is written for, or to one computer.
const FORBIDDEN = ["agent-os", "CLAUDE_PLUGIN_ROOT", "video-editor", "/content ", "`/davinci", "`/aftereffects", "INSTALL.md", "agent-sandbox", "monorepo", "/home/", "/Users/", "~/", "model_hint", "SKILL.md", "http://", "@gmail"];

// One file of the source as it stands in the package. `path` counts from the folder that holds both hubs.
export function convert(path: string, text: string, changes: Change[] = []): string {
  let next = text.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n+/, "").replace(/^Plugin root: .*\n+/m, "");
  for (const [find, replace] of changes) {
    if (!next.includes(find)) throw new Error(`${path} no longer says "${find}": read the new text and change CHANGES`);
    next = next.replace(find, () => replace);
  }
  // Whoever sits at the computer; in a brand "owner" is a role.
  next = next.replace(/\bowner\b/g, "person");
  return next.replace(/\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/((?:davinci|aftereffects)\/[\w./-]+)/g, (_, target: string) => {
    const step = posix.relative(posix.dirname(path), guide(target));
    return step.startsWith(".") ? step : `./${step}`;
  });
}

// Words that may not be published, in a text or in the name of its file, and links to files that are not there.
export function faults(files: Files, forbidden: string[] = []): string[] {
  return [...files].flatMap(([path, text]) => {
    const has = (value: string) => [...FORBIDDEN, ...forbidden].filter((w) => value.toLowerCase().includes(w.toLowerCase()));
    const words = [...has(path).map((w) => `${path}: forbidden "${w}" in its name`), ...has(text).map((w) => `${path}: forbidden "${w}"`)];
    const links = [...text.matchAll(/`(\.{1,2}\/[^`\s]+)`|\]\(([^)#\s]+)[^)]*\)/g)].map((m) => (m[1] ?? m[2]) as string).filter((link) => !/^[a-z]+:/.test(link));
    const name = isSkillName(path) ? [] : [`${path}: a name has letters, numbers, dots, dashes and lines only`];
    return [...name, ...words, ...links.filter((link) => !files.has(posix.join(posix.dirname(path), link))).map((link) => `${path}: ${link} is not there`)];
  });
}

export function collect(source: string): Files {
  const files: Files = new Map(), used = new Set<string>();
  for (const hub of HUBS) for (const entry of readdirSync(join(source, hub), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = join(entry.parentPath, entry.name), path = relative(source, full).split(sep).join("/");
    if (!path.endsWith(".md")) throw new Error(`${path} is no text: decide whether it may be published`);
    files.set(guide(path), convert(path, readFileSync(full, "utf8"), CHANGES[path]));
    used.add(path);
  }
  for (const path of Object.keys(CHANGES)) if (!used.has(path)) throw new Error(`${path} is no longer in the source: change CHANGES`);
  return files;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { forbid: { type: "string", multiple: true } } });
  const checkout = positionals[0], source = resolve(checkout ?? "", "plugin", "skills"), target = join(import.meta.dirname, "..", "skills", "video");
  if (!checkout || !HUBS.every((hub) => existsSync(join(source, hub)))) throw new Error("usage: node scripts/sync-video-skills.ts <checkout that holds plugin/skills> [--forbid word]...");
  const files = collect(source), found = faults(files, values.forbid);
  if (found.length) {
    process.stderr.write(`Nothing was written:\n${found.join("\n")}\n`);
    process.exit(1);
  }
  for (const hub of HUBS) rmSync(join(target, hub), { recursive: true, force: true });
  for (const [path, text] of files) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    writeFileSync(join(target, path), text);
  }
  process.stdout.write(`${files.size} files in skills/video\n`);
}
