// local.yaml: where things are on this computer, such as footage. It is never in git.
import { z } from "zod";

export const localSchema = z.looseObject({ folders: z.record(z.string(), z.string().min(1)).optional() });
