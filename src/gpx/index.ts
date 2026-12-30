// `brand gpx`: the numbers of a route and its overlays, in the colors of the brand when there is one.
import { existsSync } from "node:fs";
import { inside } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { FILES, loadFormats, loadLook } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { STANDARD_FORMATS } from "../schemas/formats.ts";
import { gpxSchema } from "../schemas/systems.ts";
import { colorsOf, overlays } from "./overlays.ts";
import { report, type Report } from "./report.ts";
import { route } from "./route.ts";

export interface GpxOptions { out: string; root?: string | undefined; wind?: number | undefined; frames?: number | undefined; format?: string | undefined }

export async function gpx(file: string, { out, root, wind, frames = 0, format = "wide" }: GpxOptions): Promise<Report & { files: string[] }> {
  if (wind !== undefined && !(wind >= 0 && wind <= 360)) throw new BrandError("wind is where it comes from, in degrees from 0 to 360");
  if (!existsSync(file)) throw new BrandError(`${file} is not there`);
  const settings = root && existsSync(inside(root, FILES.gpx)) ? loadYaml(root, FILES.gpx, gpxSchema).data : {};
  const formats = root ? loadFormats(root) : STANDARD_FORMATS, size = formats[format];
  if (!size) throw new BrandError(`${format} is no format: ${Object.keys(formats).join(", ")}`);
  const spots = route(file), from = wind ?? settings.wind;
  const files = await overlays(spots, { out, size, frames, wind: from, profileHeight: settings.profile_height, colors: colorsOf(root ? loadLook(root) : undefined) });
  return { ...report(spots, from), files };
}
