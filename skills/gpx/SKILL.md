---
name: gpx
description: Make facts, maps, profiles and video overlays from a GPX route. Use for a .gpx file, "draw the route", "how long is the climb".
---

# Routes

Read [how-we-work.md](../start/references/how-we-work.md) once per session. Planning new routes is not part of this.

1. **Protect the person.** A recording often starts and ends at a home and carries times. Ask whether it does before anything of it is shown. If so, cut those parts from a copy of the file and use only the copy. The GPX file itself is not sent to the hub and not posted.
2. **Read it:** `brand gpx '<file>' --out out/<short-name>`. It prints length, ascent, the highest point and the climbs, and draws profile, map and climb on a transparent ground. `--wind <degrees>` is where the wind comes from and marks the parts where it blows from the side.
3. **Check it against what is known** of the route: a break in the recording or a tunnel gives wrong meters. Say that ascent is calculated and differs from other devices. Use only numbers the command printed or the person gave.
4. **For a post,** use the templates `cover`, `map` and `climb` in a draft, with the file beside it; they and the pictures are in `visuals`.
5. **For a video,** `--frames <n>` draws the route as a sequence of n pictures (length of the shot times its frame rate) and `--format story` makes them vertical. Lay them over the picture with `video`.
6. **Look at every picture:** the names, the direction, the marked part, and that no home can be recognised.
