// Which files may be sent: those of the brand, and those in the folders that local.yaml of this computer names.
// Without a brand, those beside the plan. A plan cannot reach other files.
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { contains, real } from "../brand/paths.ts";
import { BrandError } from "../brand/problem.ts";
import { findBrand } from "../brand/repo.ts";
import { loadYaml } from "../brand/yaml.ts";
import { localSchema } from "../schemas/local.ts";

const around = (folder: string) => {
  try {
    return findBrand(folder);
  } catch {
    return undefined;
  }
};

export function locator(planFile: string, brand = around(dirname(planFile))): (path: string) => string {
  const root = brand ?? dirname(planFile);
  const local = brand && existsSync(join(brand, "local.yaml")) ? loadYaml(brand, "local.yaml", localSchema).data.folders ?? {} : {};
  const allowed = [root, ...Object.values(local).map((folder) => resolve(root, folder))].map(real);
  return (path) => {
    // A relative path counts from the brand.
    const file = resolve(root, path), found = real(file);
    if (!allowed.some((folder) => contains(folder, found))) throw new BrandError(`${path} leads outside ${root}: move the file into the brand, or name its folder under folders in local.yaml`);
    return file;
  };
}
