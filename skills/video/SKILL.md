---
name: video
description: Cut a video, add captions, titles, color and sound, export it, in DaVinci Resolve and After Effects. Use for "edit the Reel", "subtitles", "render".
---

# Video

Read [how-we-work.md](../start/references/how-we-work.md) once per session.

| Work | Read |
|---|---|
| A whole video, from footage to finished files | [production.md](davinci/playbooks/production.md) |
| Cut, color, sound, captions, simple titles, export | [the guide to DaVinci Resolve](davinci/guide.md) |
| Moving graphics, composites, one design in many versions | [the guide to After Effects](aftereffects/guide.md) |

The guides write a tool as `mcp__<server>__<tool>`; your client can show the server under a slightly different name. DaVinci Resolve needs the Studio edition for its server, After Effects does not run on Linux. Without either, write the script, the shot list, the cut list and the caption texts, and say what has to be done by hand.

## What is the same for every video of this brand

1. **Where things are:** `folders` of `local.yaml` names the footage and the projects on this computer. When it is missing, ask and write it as `start` describes. Footage, projects and renders stay there and are never saved with the brand.
2. **The text** is an agreed draft with `format: reel`. Its `script` has the spoken line, the large word and the shot. What was really said in the recording wins over the script; tell the person where they differ.
3. **The look** comes from `design/kit.yaml`: `type` and `captions` for fonts and colors of the text, `look` for the grade or the LUT, `motion` for how things move and what to avoid, `logo` for where it may stand. Recipes of this brand are in `visuals/video/`. What is `null` there is undecided: ask, do not choose for the brand.
4. **Large words and small text** follow [layout-rules.md](../visuals/references/layout-rules.md).
5. **The cover** is the `cover` of the draft, drawn with `visuals`.
6. **Music, footage and voices** need a license or a consent the person can name. A cloned voice or an AI presenter only when the kit names it, and it is marked as made by AI.
7. **Look and measure** before you call it done, as the guides say. You cannot hear: the person listens to it once in full.

The finished file goes to the hub with `send`.
