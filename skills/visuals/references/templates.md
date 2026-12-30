# Templates

Fields with `?` can be left out. Put a text with a comma, a colon or a quotation mark in quotes.

| Template | Fields | For |
|---|---|---|
| `hook` | `chips?`, `title`, `text?` | the first slide, a cover |
| `point` | `number?`, `title`, `text` | one step or reason |
| `compare` | `title?`, `before: { label, text }`, `after: { label, text }` | two states side by side |
| `checklist` | `title`, `items` | things to have or do |
| `statement` | `text`, `name?` | one sentence that stands alone |
| `news` | `chips?`, `title`, `text`, `source?` | something that happened, with its source |
| `offer` | `chips?`, `title`, `facts: [{ name, value }]`, `action` | a course, an event, a product |
| `question` | `title`, `options` | a question with answers to choose from |
| `cta` | `title`, `text?`, `action` | the last slide |
| `card` | `title`, `text?`, `action?` | a title over a photo |
| `overlap` | `over`, `under`, `photo` | two large words around a photo |
| `pair` | `title`, `text`, `photos: [{ photo }, { photo }]` | two photos that belong together |
| `spread` | `over`, `small`, `under` | two large words and a small one between them |
| `quote` | `name`, `text`, `photo` | what a named person really said |
| `stat` | `value`, `text`, `photo` | one number with its meaning |

For routes and races, drawn from a GPX file beside the draft:

| Template | Fields |
|---|---|
| `cover` | `chips`, `title`, `profile?: { gpx, from, to, flags? }` |
| `map` | `title`, `text`, `gpx`, `from`, `to`, `wind?`, `hot?: [[km, km]]` |
| `climb` | `title`, `name`, `gpx`, `facts?`, `km?: [from, to]` |
| `ratings` | `title`, `rows: [{ stars, names }]` |
| `times` | `title`, `rows: [{ time, names }]` |

Every slide also takes `photo`, `focus` (the part that stays when it is cut, as `"30% 20%"`), `tone` (`dark`, `pale`, `accent`) and `series`, a name from `colors.series` of the kit.

In a title `*word*` is the key word, shown the way the kit says. `~word~` gets a brushed line, for brands that draw by hand.
