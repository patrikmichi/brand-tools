// Puts a module that runs in a page into one script.
import { fileURLToPath } from "node:url";
import { extname } from "node:path";
import { build } from "esbuild";

// `entry` is named without its ending: .ts beside the sources, .js in the built package.
export async function bundle(entry: URL): Promise<string> {
  const result = await build({ entryPoints: [`${fileURLToPath(entry)}${extname(fileURLToPath(import.meta.url))}`], bundle: true, write: false, format: "esm", platform: "browser", minify: true, logLevel: "silent" });
  return (result.outputFiles[0]?.text ?? "").replaceAll("</script", "<\\/script");
}
