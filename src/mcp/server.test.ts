import assert from "node:assert/strict";
import { cpSync, existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { change, FIXTURES, sampleBrand, temporary } from "../testing/fixture.ts";

const cli = join(import.meta.dirname, "..", "cli", "main.ts");

async function connect(args: string[]) {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [cli, "mcp", ...args], env: process.env as Record<string, string>, stderr: "inherit" }));
  return client;
}
const call = async (client: Client, name: string, args: Record<string, unknown> = {}) => {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content as { type: string; text: string }[];
  return { error: result.isError === true, text: first?.text ?? "", data: result.structuredContent as Record<string, unknown> };
};

test("in one brand: typed tools, hints and a rendered post", async () => {
  const root = sampleBrand();
  const client = await connect(["--brand", root]);
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["brief", "check", "draft", "gpx", "news", "plan", "render"]);
    assert.ok(tools.every((t) => t.inputSchema && t.outputSchema));
    assert.deepEqual(tools.filter((t) => t.annotations?.destructiveHint).map((t) => t.name).sort(), ["gpx", "render"]);
    assert.deepEqual(tools.filter((t) => !t.annotations?.readOnlyHint).map((t) => t.name).sort(), ["gpx", "render"]);
    const rendered = await call(client, "render", { file: "vault/04-final-content/lamp.yaml" });
    assert.equal(rendered.error, false, rendered.text);
    assert.ok(existsSync(join(root, "out", "carousel-1.png")));
    assert.equal((await call(client, "check")).data.ok, true);
    assert.equal((await call(client, "plan", { from: "2027-01-04" })).data.brand, "lantern-works");
    assert.match((await call(client, "brief")).text, /Brief: Lantern Works/);
    assert.equal(((await call(client, "draft", { file: "vault/04-final-content/lamp.yaml" })).data.problems as unknown[]).length, 0);
    cpSync(join(FIXTURES, "stage.gpx"), join(root, "visuals", "stage.gpx"));
    assert.equal((await call(client, "gpx", { file: "visuals/stage.gpx" })).data.length_km, 40.4);
  } finally {
    await client.close();
  }
});

test("over a root of two brands each tool needs the brand", async () => {
  const root = temporary("root");
  sampleBrand(join(root, "lantern-works"));
  const second = sampleBrand(join(root, "second"));
  change(second, "brand.yaml", "slug: lantern-works", "slug: second");
  const client = await connect(["--root", root]);
  try {
    const { tools } = await client.listTools();
    assert.ok(tools.every((t) => (t.inputSchema.required ?? []).includes("brand")));
    for (const brand of ["lantern-works", "second"]) {
      const rendered = await call(client, "render", { brand, file: "vault/04-final-content/lamp.yaml" });
      assert.equal(rendered.error, false, rendered.text);
      assert.ok(existsSync(join(root, brand, "out", "carousel-1.png")));
    }
    assert.equal((await call(client, "check", {})).error, true);
    assert.equal((await call(client, "check", { brand: "third" })).error, true);
    const across = await call(client, "draft", { brand: "second", file: "../lantern-works/vault/04-final-content/lamp.yaml" });
    assert.match(across.text, /leads outside/);
  } finally {
    await client.close();
  }
});

test("a path with .. or a link that leads outside the brand is refused", async () => {
  const root = sampleBrand(), outside = temporary("outside");
  cpSync(join(root, "visuals", "samples.yaml"), join(outside, "posts.yaml"));
  cpSync(join(FIXTURES, "stage.gpx"), join(outside, "stage.gpx"));
  // A junction needs no special right on Windows.
  symlinkSync(outside, join(root, "elsewhere"), "junction");
  const client = await connect(["--brand", root]);
  try {
    const refused: [string, Record<string, unknown>][] = [
      ["render", { file: "../posts.yaml" }], ["render", { file: join(outside, "posts.yaml") }], ["render", { file: "elsewhere/posts.yaml" }],
      ["render", { out: "elsewhere/new" }], ["render", { out: "../out" }], ["draft", { file: "elsewhere/posts.yaml" }],
      ["gpx", { file: "elsewhere/stage.gpx" }], ["plan", { results: "elsewhere/posts.yaml" }],
    ];
    for (const [name, args] of refused) {
      const result = await call(client, name, args);
      assert.ok(result.error && result.text.includes("leads outside"), `${name} ${JSON.stringify(args)}: ${result.text}`);
    }
    assert.equal(existsSync(join(outside, "new")), false);
  } finally {
    await client.close();
  }
});

test("an error says how to fix the problem", async () => {
  const root = sampleBrand();
  const client = await connect(["--brand", root]);
  try {
    assert.match((await call(client, "brief", { pillar: "Gardening" })).text, /no pillar: Repair, Patience/);
    assert.match((await call(client, "render", { file: "visuals/none.yaml" })).text, /name a posts or draft file/);
  } finally {
    await client.close();
  }
});
