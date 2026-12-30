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

The format of a brand repository: [docs/brand-repository.md](docs/brand-repository.md). A sample is in `fixtures/sample`.

## Development

```bash
npm ci
npm run check    # types, tests, build
```

The files of a brand are read as data. Its templates in `visuals/templates/` are code and run when its pictures are drawn.
