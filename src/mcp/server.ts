// The MCP server over stdio. In one brand repository the brand is known; over a root of several each tool takes `brand`.
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { BrandError } from "../brand/problem.ts";
import { listBrands } from "../brand/repo.ts";
import { TOOLS } from "./tools.ts";

export type Scope = { brand: string } | { root: string };

const version = (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }).version;

export function createServer(scope: Scope): McpServer {
  const server = new McpServer({ name: "brand-tools", version });
  const slugs = "root" in scope ? [...listBrands(scope.root).keys()] : [];
  if ("root" in scope && !slugs.length) throw new BrandError(`no folder with a brand.yaml directly in ${scope.root}: point --root at the folder that holds the brand repositories`);
  const which = "root" in scope ? { brand: z.enum(slugs as [string, ...string[]]).describe("the slug of the brand") } : {};
  for (const [name, tool] of Object.entries(TOOLS)) {
    server.registerTool(name, {
      title: tool.title,
      description: tool.description,
      inputSchema: z.strictObject({ ...which, ...tool.input }),
      outputSchema: tool.output,
      // A tool that writes replaces files of the same name.
      annotations: { readOnlyHint: tool.reads, destructiveHint: !tool.reads, openWorldHint: name === "news" },
    }, async (args: Record<string, unknown>) => {
      try {
        const { brand, ...rest } = args;
        const root = "brand" in scope ? scope.brand : listBrands(scope.root).get(String(brand));
        if (!root) throw new BrandError(`there is no brand ${String(brand)} under the root any more`);
        const result = tool.output.parse(await tool.run(root, rest as never));
        return { content: [{ type: "text" as const, text: JSON.stringify(result) }], structuredContent: result };
      } catch (error) {
        return { content: [{ type: "text" as const, text: (error as Error).message }], isError: true };
      }
    });
  }
  return server;
}

export const serve = (scope: Scope) => {
  // Built once before serving, so that a wrong folder stops the start with a message.
  createServer(scope);
  return serveStdio(() => createServer(scope), { onerror: (error) => process.stderr.write(`${error.message}\n`) });
};
