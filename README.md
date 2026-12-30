# brand-tools

The code that brand repositories share: a command (`brand`) and a local MCP server. A brand repository holds what a brand knows and makes; this package reads it, checks it, renders it and plans it.

Needs Node.js 24, git and, for pictures, Chrome or Chromium.

```bash
npm install -g @patrikmichi/brand-tools
brand check            # in a brand repository
```

| Command | Does |
|---|---|
| `brand check [folder]` | formats of all files, text rules, colors and contrast |
| `brand plan [--days 14] [--results file]` | what is due, coming events, results of last month |
| `brand brief [--pillar x] [--format x] [--topic x]` | everything needed to write, with an empty draft |
| `brand draft <draft.yaml \| note.md>` | a draft against the rules; a finished note as a draft |
| `brand vault new \| move \| list` | notes: add, move between stages with links kept, what waits |
| `brand render [posts.yaml \| draft.yaml] [--out folder]` | pictures in the size of their format; for a draft also caption and script |
| `brand preview [--out page.html] [--root folder]` | one self-contained page with samples, type and colors |
| `brand news [--days 2] [--top 15]` | what the sources of `systems/news.yaml` report, one entry per story |
| `brand gpx <file> [--wind deg] [--frames n]` | length, ascent, climbs, and profile, map and climb on a transparent ground |
| `brand doctor [folder]` | Node.js, git, Chrome, fonts, the hub, Resolve and After Effects, each with how to fix it |
| `brand upload <plan.json>` | files to the addresses of a plan, with continuation ([format](docs/upload-plan.md)) |
| `brand mcp [--root folder]` | the same functions as MCP tools over stdio |

Chrome is found where each system installs it; `CHROME` names another one. Fonts that have no files in the brand come from Google Fonts or the `css` address of the kit and are kept in the cache folder of the system (`BRAND_CACHE`).

Rules of layout and motion: [docs/layout-rules.md](docs/layout-rules.md).

The format of a brand repository: [docs/brand-repository.md](docs/brand-repository.md). A sample is in `fixtures/sample`.

## MCP

In a brand repository, `.mcp.json` starts the server like this:

```json
{ "mcpServers": { "brand": { "command": "npx", "args": ["-y", "@patrikmichi/brand-tools", "mcp"] } } }
```

With `--root <folder>` it serves every brand repository directly in that folder, and each tool takes `brand`. Tools: `plan`, `brief`, `draft`, `check`, `news` (read only), `render`, `gpx`. Paths are those of the brand; a path or link that leads outside it is refused.

## Development

```bash
npm ci
npm run check    # types, tests, build
```

`BRAND_KITS=<folder> node --test src/render/compare.test.ts` draws the samples of an earlier set of kits with their renderer (needs Bun) and with this one, and compares the pictures.

The files of a brand are read as data. Its templates in `visuals/templates/` are code and run when its pictures are drawn.
