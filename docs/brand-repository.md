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
| `vault/<stage>/` | notes (`.md`) and drafts (`.yaml`); a finished draft has `topic`, `hook` and `cta` |

Stages: `00-inbox`, `01-raw-ideas`, `02-developed-ideas`, `03-drafts`, `04-final-content`, `05-shot-material`, `06-content-plan`, `07-archive`.

A draft is finished when it lies in `04-final-content` or has `status: approved`. `hook` is one of `question`, `claim`, `number`, `story`, `how-to`, `other`; `cta` one of `none`, `comment`, `save`, `share`, `link`, `buy`.
