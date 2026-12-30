# brand-tools

The code that brand repositories share: a command (`brand`) and a local MCP server. A brand repository holds what a brand knows and makes; this package reads it, checks it, renders it and plans it.

Needs Node.js 24, git and, for pictures, Chrome or Chromium.

```bash
npm install -g @patrikmichi/brand-tools
brand new my-brand     # a new brand repository
brand check            # in a brand repository
```

| Command | Does |
|---|---|
| `brand new <slug> [--name x] [--languages sk,en] [--timezone Europe/Bratislava] [--systems news,gpx] [--out folder]` | a new brand repository from `template/`, with the shared skills and an empty git history on `main`; an option left out takes the slug, `en` and the zone of the computer |
| `brand check [folder]` | formats of all files, text rules, colors and contrast, shared skills equal to this version |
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
| `brand update [folder]` | writes the shared skills of this version; a file changed by hand is listed and stays |
| `brand mcp [--root folder]` | the same functions as MCP tools over stdio |
| `brand mcp --app davinci_resolve\|aftereffects` | the server of that program where it is installed on a Mac, else a server without tools, also when that server cannot be installed or started |

Chrome is found where each system installs it; `CHROME` names another one. Fonts that have no files in the brand come from Google Fonts or the `css` address of the kit and are kept in the cache folder of the system (`BRAND_CACHE`).

Rules of layout and motion: [docs/layout-rules.md](docs/layout-rules.md).

The format of a brand repository: [docs/brand-repository.md](docs/brand-repository.md). A sample is in `fixtures/sample`.

## MCP

In a brand repository, `.mcp.json` starts the server like this:

```json
{ "mcpServers": { "brand": { "command": "npx", "args": ["-y", "@patrikmichi/brand-tools", "mcp"] } } }
```

With `--root <folder>` it serves every brand repository directly in that folder, and each tool takes `brand`. Tools: `plan`, `brief`, `draft`, `check`, `news` (read only), `render`, `gpx`. Paths are those of the brand; a path or link that leads outside it is refused.

## A new brand

The files of a new brand are in `template/`; a name that begins with `_` is written with a dot. Its MCP settings run `node`, which finds `.brand/mcp.mjs` from whatever folder of the brand the client was opened in; that file runs the pinned version through `npx` on every system, also on Windows, where `npx` is a script. Its MCP settings start the version that wrote it, and `brand update` moves that version. `brand check` names what is left to fill in.

The video servers stand in the shared settings of every brand. Each starts the program's own server on a Mac that has the program and otherwise offers no tools, so nobody has to turn anything on and nothing fails on another computer.

## Skills

`brand update` writes the skills of `skills/` into a brand repository, for Claude (`.claude/skills/`) and for Codex (`.agents/skills/`), as equal copies: `start`, `capture`, `develop`, `write`, `review`, `plan-month`, `close-month`, `visuals`, `video`, `send`, `save`, `update`, and `news` and `gpx` where `brand.yaml` lists the system. Three documents of `docs/` go with them as references.

`.brand-tools.json` keeps the version and the hash of each file as it was written, and belongs in git. A file that differs from its hash was changed by hand: the update lists it and leaves it, and `brand check` shows it as open. To take the shared file again, move the changed one away and run `brand update`. Skills of the brand itself lie beside the shared ones and are never touched. Line endings do not count as a change.

## License

All rights reserved: the code may be read, and people invited to work on a brand may run it for that work ([LICENSE](LICENSE)). Dependencies keep their own licenses.

## Development

```bash
npm ci
npm run check    # types, tests, build, contents of the package
```

`BRAND_KITS=<folder> node --test src/render/compare.test.ts` draws the samples of an earlier set of kits with their renderer (needs Bun) and with this one, and compares the pictures.

`node scripts/sync-video-skills.ts <checkout> [--forbid word]...` copies the playbooks for DaVinci Resolve and After Effects into `skills/video/`. It replaces the passages about the setup they were written for, and stops when one of those has changed, when a forbidden word is left or when a path leads nowhere. Names that may not be published are given with `--forbid`, so that they are not in this repository.

How a version is released: [docs/releasing.md](docs/releasing.md).

The files of a brand are read as data. Its templates in `visuals/templates/` are code and run when its pictures are drawn.
