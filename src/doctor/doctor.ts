// What a computer needs for a brand, and how to get what is missing.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inside } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { FILES, loadLook } from "../brand/repo.ts";
import { launch, findChrome } from "../render/browser.ts";
import { fonts } from "../render/fonts.ts";
import { templateFiles } from "../render/own.ts";

// `optional` is missing and only some work needs it.
export interface Finding { name: string; state: "ok" | "missing" | "optional"; detail: string; fix?: string }

const ok = (name: string, detail: string): Finding => ({ name, state: "ok", detail });
const missing = (name: string, detail: string, fix: string): Finding => ({ name, state: "missing", detail, fix });

export const node = (version = process.versions.node): Finding =>
  Number(version.split(".")[0]) >= 24 ? ok("Node.js", version) : missing("Node.js", `${version} is too old`, "install Node.js 24 from nodejs.org");

function git(): Finding {
  try {
    return ok("git", execFileSync("git", ["--version"], { encoding: "utf8" }).trim());
  } catch {
    return missing("git", "not found", process.platform === "darwin" ? "run xcode-select --install" : "install git from git-scm.com");
  }
}

async function chrome(): Promise<Finding> {
  try {
    const path = findChrome(), browser = await launch();
    await browser.close();
    return ok("Chrome", path);
  } catch (error) {
    return missing("Chrome", (error as Error).message.split("\n")[0] ?? "", "install Google Chrome, or set CHROME to the path of Chrome or Chromium");
  }
}

async function typefaces(root: string): Promise<Finding> {
  try {
    const found = await fonts(root, loadLook(root), new Map());
    return ok("Fonts", [...found.keys()].join(", ") || "none in the kit");
  } catch (error) {
    if (!(error instanceof BrandError)) throw error;
    return missing("Fonts", error.message, "put the font files into design/fonts/ and name them in design/kit.yaml, or check the network");
  }
}

// The command signs in nowhere; the AI client does, when the brand names the server of the hub.
function hub(root: string): Finding {
  const named = [".mcp.json", join(".codex", "config.toml")].filter((file) => {
    try {
      return /\bviews\b/.test(readFileSync(inside(root, file), "utf8"));
    } catch {
      // Not there, or a link that leads out of the brand: it is not read.
      return false;
    }
  });
  return named.length
    ? ok("views", `named in ${named.join(" and ")}: sign in there from your AI client`)
    : { name: "views", state: "optional", detail: "the hub is not named for Claude or Codex", fix: "add the views server to .mcp.json and .codex/config.toml" };
}

const listed = (folder: string, pattern: RegExp) => (existsSync(folder) ? readdirSync(folder).filter((f) => pattern.test(f)).map((f) => join(folder, f)) : []);

export function video(platform = process.platform, env = process.env): Finding[] {
  const programs = env.PROGRAMFILES ?? "C:\\Program Files";
  const resolve = platform === "darwin" ? "/Applications/DaVinci Resolve/DaVinci Resolve.app" : platform === "win32" ? join(programs, "Blackmagic Design", "DaVinci Resolve", "Resolve.exe") : "/opt/resolve/bin/resolve";
  const adobe = platform === "darwin" ? listed("/Applications", /^Adobe After Effects/) : platform === "win32" ? listed(join(programs, "Adobe"), /^Adobe After Effects/) : [];
  return [
    existsSync(resolve) ? ok("DaVinci Resolve", resolve) : { name: "DaVinci Resolve", state: "optional", detail: "not found, needed for video", fix: "install it from blackmagicdesign.com" },
    adobe[0] ? ok("After Effects", adobe[0]) : { name: "After Effects", state: "optional", detail: platform === "linux" ? "does not run on Linux" : "not found, needed for motion graphics", ...(platform === "linux" ? {} : { fix: "install it with Adobe Creative Cloud" }) },
  ];
}

export async function doctor(root: string | undefined): Promise<Finding[]> {
  const found = [node(), git(), await chrome()];
  if (root) {
    found.push(await typefaces(root), hub(root));
    const own = templateFiles(root);
    found.push(ok("Own templates", own.length ? `${own.join(", ")}: this code runs when pictures of the brand are drawn` : "none"));
  } else {
    found.push({ name: "Brand", state: "optional", detail: `no ${FILES.brand} here, so fonts, the hub and templates were not looked at`, fix: "run it in a brand repository" });
  }
  return [...found, ...video()];
}
