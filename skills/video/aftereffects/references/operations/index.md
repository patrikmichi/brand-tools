# The After Effects tools

The server runs a fixed set of checked operations; it has no tool for free scripts.

| Tool | Use |
|---|---|
| `mcp__aftereffects__status`, `mcp__aftereffects__launch` | what is open; start the app |
| `mcp__aftereffects__open_project` | open a working copy, or make a new project |
| `mcp__aftereffects__items`, `mcp__aftereffects__comp`, `mcp__aftereffects__properties` | read items, layers, and the values, keys and expressions of a layer |
| `mcp__aftereffects__find` | effects, fonts, render and output templates that exist here |
| `mcp__aftereffects__operations` | the fields of an operation, before its first use |
| `mcp__aftereffects__apply` | change the working copy with a list of operations, as one undo step |
| `mcp__aftereffects__undo`, `mcp__aftereffects__save` | take back the last step; save the copy |
| `mcp__aftereffects__frames` | PNG frames to look at |
| `mcp__aftereffects__check` | missing footage and fonts, failing expressions |
| `mcp__aftereffects__render`, `mcp__aftereffects__render_status`, `mcp__aftereffects__render_cancel` | render in the background |

## Operations

- Project: `create_comp`, `set_comp`, `duplicate_comp`, `create_folder`, `import_file`, `set_item`, `delete_item`.
- Layers: `add_layer` (source, text, shape, solid, null, adjustment, camera, light), `set_layer` (times, parent, blend mode, matte, order, switches), `duplicate_layer`, `delete_layer`, `replace_source`, `precompose`.
- Content: `text`, `shape`, `mask`, `add_effect`, `remove_property`, `set`, `keyframes`, `expression`, `marker`.

## How they behave

- A layer or item is a name, or its id as a number. Ids stay; an index changes with every new layer, so the tools take none. A name used twice is refused.
- A property is a path of match names, such as `["ADBE Transform Group", "ADBE Position"]`. Match names work in every language version. Read an effect's own with `mcp__aftereffects__properties`.
- Times are seconds of the composition: frame 12 at 25 fps is 0.48. Positions are pixels from the top left. A shape's own position counts from the layer's.
- `apply` stops at the first failed operation and keeps what was done before it. Read `failed` and `changed`; undo, or go on from there. Never send the whole batch again on top.
- Undo takes back the last step in the application, whoever made it. Use it right after your own.
- An expression is JavaScript. One that fails is removed and reported.
- A call without an answer may still run. Look at the app, then read the state again before you repeat it.

## Common match names

| What | Path |
|---|---|
| Transform | `ADBE Transform Group` with `ADBE Anchor Point`, `ADBE Position`, `ADBE Scale`, `ADBE Rotate Z`, `ADBE Opacity` |
| Text | `ADBE Text Properties`, `ADBE Text Document` |
| Effects | `ADBE Effect Parade`, then the effect's name |
| Masks | `ADBE Mask Parade`, then the mask's name, then `ADBE Mask Shape`, `ADBE Mask Feather` |
| Shapes | `ADBE Root Vectors Group`, the group's name, `ADBE Vectors Group`, then `ADBE Vector Filter - Trim` with `ADBE Vector Trim Start`, `ADBE Vector Trim End` |
| Time remapping | `ADBE Time Remapping`, after `set_layer` with `time_remap` |

## What they cannot do

Tracking, Roto Brush, Content-Aware Fill, puppet pins, text animators, third-party panels, plugin windows, color management settings and new output templates. Those go to computer use or the person.
