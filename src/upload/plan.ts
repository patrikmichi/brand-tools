// The plan of an upload: which file goes to which presigned address. The format is described in docs/upload-plan.md.
import { z } from "zod";

// Only TLS, except towards the own computer.
const address = z.url().refine((value) => {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return protocol === "https:" || (protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(hostname));
}, "an https address");

const headers = z.record(z.string(), z.string()).optional();
const file = {
  path: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/, "64 lower case hex characters"),
  size: z.number().int().positive(),
};
const single = z.strictObject({ ...file, url: address, headers });
const multipart = z.strictObject({
  ...file,
  upload_id: z.string().min(1),
  part_size: z.number().int().positive(),
  parts: z.array(z.strictObject({ number: z.number().int().min(1).max(10_000), url: address, headers })),
  complete: z.strictObject({ url: address, headers }).optional(),
});

export const planSchema = z.strictObject({ version: z.literal(1), files: z.array(z.union([single, multipart])).min(1).max(20) });
export type UploadPlan = z.infer<typeof planSchema>;
export type PlanFile = UploadPlan["files"][number];
export type MultipartFile = z.infer<typeof multipart>;
export const isMultipart = (entry: PlanFile): entry is MultipartFile => "parts" in entry;
