// Finds Chrome or Chromium on Linux, macOS and Windows, and opens pages that can reach nothing outside their own file.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { BrandError } from "../brand/problem.ts";

const mac = ["Google Chrome.app/Contents/MacOS/Google Chrome", "Chromium.app/Contents/MacOS/Chromium", "Microsoft Edge.app/Contents/MacOS/Microsoft Edge"];
const windows = [["Google", "Chrome", "Application", "chrome.exe"], ["Chromium", "Application", "chrome.exe"], ["Microsoft", "Edge", "Application", "msedge.exe"]];
const linux = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"];

// The headless shell that Playwright keeps, newest first. It draws without a desktop session.
function shells(platform: NodeJS.Platform, env: NodeJS.ProcessEnv): string[] {
  const cache = platform === "darwin" ? join(homedir(), "Library", "Caches") : platform === "win32" ? env.LOCALAPPDATA ?? "" : join(homedir(), ".cache");
  const root = join(cache, "ms-playwright");
  if (!cache || !existsSync(root)) return [];
  return readdirSync(root).filter((f) => f.startsWith("chromium_headless_shell-")).sort().reverse().flatMap((version) =>
    readdirSync(join(root, version), { withFileTypes: true }).filter((e) => e.isDirectory()).flatMap((e) =>
      ["chrome-headless-shell", "headless_shell", "chrome-headless-shell.exe"].map((name) => join(root, version, e.name, name))));
}

export function chromeCandidates(platform = process.platform, env = process.env): string[] {
  if (platform === "darwin") return ["/Applications", join(homedir(), "Applications")].flatMap((base) => mac.map((app) => join(base, app)));
  if (platform === "win32") {
    const bases = [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter((b): b is string => Boolean(b));
    return windows.flatMap((parts) => bases.map((base) => join(base, ...parts)));
  }
  const folders = [...new Set(["/usr/bin", "/usr/local/bin", "/snap/bin", ...(env.PATH ?? "").split(delimiter).filter(Boolean)])];
  return linux.flatMap((name) => folders.map((folder) => join(folder, name)));
}

export function findChrome(): string {
  const asked = process.env.CHROME;
  if (asked) {
    if (existsSync(asked)) return asked;
    throw new BrandError(`CHROME is ${asked}, which is not there`);
  }
  const found = [...shells(process.platform, process.env), ...chromeCandidates()].find((path) => existsSync(path));
  if (!found) throw new BrandError("no Chrome found: install Google Chrome, or set CHROME to the path of Chrome or Chromium");
  return found;
}

// The first line of what Chrome or the system said, without what Puppeteer writes around it.
function reason(error: unknown): string {
  const [head = "", said = ""] = String((error as Error).message).split("\nstderr:\n");
  return (said.trim() || head.replace(/^Failed to launch the browser process:/, "").trim()).split("\n")[0] ?? "";
}

export async function launch(): Promise<Browser> {
  const executablePath = findChrome();
  try {
    return await puppeteer.launch({ executablePath, headless: /headless[-_]shell/.test(executablePath) ? "shell" : true, args: ["--no-sandbox", "--hide-scrollbars", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  } catch (error) {
    throw new BrandError(`Chrome did not start (${executablePath}): install Google Chrome again, or set CHROME to another Chrome or Chromium. It said: ${reason(error)}`);
  }
}

export async function openPage(browser: Browser, width: number, height: number): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  await page.setRequestInterception(true);
  page.on("request", (request) => void (/^(file|data|blob):/.test(request.url()) ? request.continue() : request.abort()));
  return page;
}

const LIMIT = 30_000, LATE = Symbol("late");

async function within<T>(work: Promise<T>, limit: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([work, new Promise<never>((_, late) => void (timer = setTimeout(late, limit, LATE)))]);
  } finally {
    clearTimeout(timer);
  }
}

// A frozen Chrome may not answer the request to close either.
const discard = (browser: Browser) => within(browser.close(), 5_000).catch(() => void browser.process()?.kill("SIGKILL"));

// Draws one picture after the other in one Chrome, so that the page drawn is the one in front. A picture that takes
// longer than its limit, or loses Chrome, is drawn once more in a new one.
export function drawer(limit = LIMIT) {
  let browser: Browser | undefined;
  const close = async () => {
    const open = browser;
    browser = undefined;
    if (open) await discard(open);
  };
  const draw = async <T>(picture: string, take: (browser: Browser) => Promise<T>, more = 0): Promise<T> => {
    for (let again = false; ; again = true) {
      const used = (browser ??= await launch());
      try {
        return await within(take(used), limit + more);
      } catch (error) {
        if (error !== LATE && used.connected) throw error;
        await close();
        if (again) throw new BrandError(`${picture}: Chrome stopped answering, also after starting it again; close other programs and try once more`);
      }
    }
  };
  return { draw, close };
}
