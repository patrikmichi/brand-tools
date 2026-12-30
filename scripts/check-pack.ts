// Fails when the package would hold a file it may not: a font, a picture, a test, a fixture or anything outside its folders.
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const FOLDERS = ["dist", "docs", "skills", "template"];
const FILES = ["package.json", "README.md", "LICENSE"];
// No file of the template is a picture or a font, so none is let through.
const BINARY = /\.(woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg|ico|bmp|tiff?|psd|mp4|mov|pdf)$/i;
const TEST = /(^|\/)(testing|fixtures?|__tests__)\/|\.test\.[cm]?[jt]s$/;

export const unwanted = (paths: string[]) => paths.filter((path) => BINARY.test(path) || TEST.test(path) || !(FILES.includes(path) || FOLDERS.some((folder) => path.startsWith(`${folder}/`))));

interface Packed { files: { path: string }[] }

function packed(): string[] {
  // npm is a script on Windows, which only a shell starts. The build has run already.
  const said = JSON.parse(execSync("npm pack --dry-run --json --ignore-scripts", { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] })) as Packed[] | Record<string, Packed>;
  const [entry] = Array.isArray(said) ? said : Object.values(said);
  return (entry as Packed).files.map((file) => file.path);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const paths = packed(), found = unwanted(paths);
  // Without the build and the template the list would be short and pass.
  const missing = ["LICENSE", "dist/cli/main.js", "template/brand.yaml"].filter((path) => !paths.includes(path));
  if (found.length) process.stderr.write(`The package may not hold:\n${found.map((p) => `  ${p}`).join("\n")}\n`);
  if (missing.length) process.stderr.write(`The package misses: ${missing.join(", ")}\n`);
  if (found.length || missing.length) process.exitCode = 1;
  else process.stdout.write(`the package holds ${paths.length} files, none it may not\n`);
}
