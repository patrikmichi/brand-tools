# Format of a brand repository

`format: 1` in `brand.yaml` names this version. Every path a file names must stay inside the repository, also through links.

| File | Holds |
|---|---|
| `brand.yaml` | `format`, `name`, `slug`, `kind`, `languages`, `timezone`, `channels` (network, account), `systems` (`news`, `gpx`) |
| `strategy/strategy.md` | for whom and why; each pillar is a `###` heading |
| `strategy/publishing.yaml` | `active`, `channels`, `week`, `months`, `event_days`, `breaking` |
| `strategy/accounts.yaml` | `watched`: network, account, note |
| `strategy/topics.yaml` | 10 to 20 `topics`, each with `name` and `search` words |
| `strategy/calendar.yaml` | `events`: name, date (`2027-02-13`, or `03-20` for every year), end, `weeks_ahead`, note |
| `writing/writing.md` | the rules as frontmatter, the guide below; quotes under `## Yes` or `## Áno` must pass the rules |
| `writing/vocabulary.md`, `writing/examples.md` | words and examples |
| `design/kit.yaml` | colors, type, fonts, logo, signature, ornament, captions, motion, scene; paths count from `design/` |
| `design/design.md` | explains the kit; a color code in it must be one of the kit, a line `Heading font: X`, `Body font: X` or `Accent font: X` must match |
| `visuals/formats.yaml` | `formats`: name to `width` and `height` |
| `visuals/samples.yaml` | sample posts: `name`, `format`, `carousel`, `series`, `slides` |
| `visuals/video/samples.yaml` | sample texts of the reel layouts on the preview page (optional) |
| `systems/news.yaml` | `sources` (name, url, kind `feed`, `hackernews`, `github` or `papers`, `first`, `only`, `days`), `pages` |
| `systems/gpx.yaml` | `wind`, `profile_height` |
| `.agents/skills/`, `.claude/skills/` | the shared skills, written by `brand update`, and skills of the brand itself under other names |
| `.brand-tools.json` | written by `brand update`: version and hashes of the shared skills; never changed by hand |
| `.mcp.json`, `.codex/config.toml` | the MCP servers for Claude and Codex, with the version of the tools |
| `.brand/mcp.mjs` | starts that version through `npx`, the same on macOS, Linux and Windows; the MCP settings find it from any folder of the brand |
| `.claude/settings.json` | gives the servers time for their first download |
| `.github/workflows/` | `brand check` on every change and a weekly pull request for a new version |
| `AGENTS.md`, `CLAUDE.md`, `docs/` | how the assistant works here and the guide for a person |
| `local.yaml` | folders of this computer, never in git; `local.example.yaml` shows the form |
| `vault/<stage>/` | notes (`.md`) and drafts (`.yaml`); a finished draft has `topic`, `hook` and `cta` |

A file that holds nothing but headings and comments says nothing yet, and `brand check` lists it as undecided.

Stages: `00-inbox`, `01-raw-ideas`, `02-developed-ideas`, `03-drafts`, `04-final-content`, `05-shot-material`, `06-content-plan`, `07-archive`.

A draft is finished when it lies in `04-final-content` or has `status: approved`; an approved one is checked in every stage. A final note counts as approved only with both `approved_at` and `approved_by`. `hook` is one of `question`, `claim`, `number`, `story`, `how-to`, `other`; `cta` one of `none`, `comment`, `save`, `share`, `link`, `buy`.

## Results

`brand plan` reads `vault/06-content-plan/results-<last month>.yaml` (or `.json`), or the file of `--results`:

```yaml
month: 2027-01
posts:
  - { title: The lamp, pillar: Repair, format: carousel, topic: lamps, link: "https://example.org/p/1", metrics: { reach: 1200, saves: null } }
watched: []
```

A value that was not reported is `null`.

## Posts

A post is a list of slides; each names a `template` and brings its texts. Shared templates: `hook`, `point`, `compare`, `checklist`, `statement`, `news`, `offer`, `question`, `cta`, `card`, `overlap`, `pair`, `spread`, `quote`, `stat`, and for routes and races `cover`, `ratings`, `times`, `map`, `climb` (with `gpx` naming a file, or points). The colors `support.route`, `route_edge`, `climb` and `climb_edge` of the kit draw them. In a title `*words*` are the key words and `~words~` get a brushed line. `tone` is `dark`, `pale` or `accent`; `photo` is looked for beside the posts file, then in `design/`; `series` picks a color of `colors.series`. `focus` is a position such as `30% 20%`. A shared template needs its fields; `brand check` and `brand render` name a missing one. Colors of the kit are codes, color names or `rgb()`/`hsl()`; `colors.on_accent` is the text on the accent. `brand check` measures a translucent text mixed with its ground, and names a translucent ground as one it cannot measure. A GPX file is one road: parts more than 200 m apart are refused.

A picture is exactly the size of its format. Text that does not fit is made smaller; when it still does not fit, nothing is written for that slide and the command fails.

## Own templates

`visuals/templates/templates.ts` (or `.mjs`, `.js`) exports `draw(slide, tools)`, which returns the markup of a slide or `undefined`, and optionally `pale`, the names of templates on the light ground. `tools` has `esc`, `title`, `chips`, `find`, `story` and `look`. Every `.css` file beside it is added to the page. This is code: it runs when pictures of this brand are drawn.

`visuals/templates/templates.yaml` names the slides that `draw` takes, such as `takes: [ratings, poster]`. `brand check` does not run the code: it checks the fields of shared templates for every other name. The list counts only while there is template code. Without the file, a brand with template code gets no such check, and `brand check` says so.
