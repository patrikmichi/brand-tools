# Production

Take a video from footage to checked, finished files. Resolve holds the edit and the finish; After Effects makes the graphics that Fusion is too small for. Each stage has its own playbook: read it when you reach the stage.

## 1. Brief

Settle these in one round of questions, and only what the request and the files leave open: purpose and audience, length, formats and platforms, languages, where the footage, music and brand files are, what must be in it, the deadline, who approves.

Write them to `production.md` in the project's folder, with a table of the stages below, their state and their result. After a break, read this file first and go on from the first stage that is not done.

Look at the footage before you promise anything: count, length, rates, sound, offline or broken files. Check which tools answer: `mcp__davinci_resolve__get_resolve_status`, `mcp__aftereffects__status`, `ffprobe`.

## 2. Stages

| Stage | Playbook | Done when |
|---|---|---|
| Script and shot plan, if there is none | the `write` skill | the person agreed to it |
| Rough cut | `./edit.md` | the story stands at the right length; **the person agreed** |
| Fine cut and picture lock | `./edit.md` | no gaps or flash frames; **the person locks the picture** |
| Graphics: simple titles | `./fusion.md` | each looked at over its shot |
| Graphics: motion, stings, versions | `../../aftereffects/playbooks/motion.md`, `../../aftereffects/playbooks/template.md` | rendered, verified and placed on the timeline |
| Composites | `../../aftereffects/playbooks/composite.md` | the shot replaced on a track above the original |
| Color | `./color.md` | shots match; one look; graphics untouched by it |
| Sound | `./audio.md` | loudness and peak measured on target |
| Captions | `./captions.md` | corrected, checked against the lock |
| Master and versions | `./deliver.md` | each file measured against its target |
| Release package | below | complete |

Skip a stage the brief does not need, and write that down. Color, sound and captions wait for the picture lock. After a change to a locked cut, go back through captions, sound and every graphic behind that point.

A vertical or square version is an edit of its own: a copy of the locked timeline, reframed shot by shot, with graphics laid out again.

## 3. Between Resolve and After Effects

- To After Effects: the shot rendered from Resolve before color, at source size and the timeline's rate, ProRes 422 HQ, with 12 frames more on both sides when there are any.
- To Resolve: ProRes 4444 with alpha for graphics, 422 HQ for whole shots, the same rate, imported into a bin `After Effects`. Read back rate and length of the imported clip; check the edges for a dark or bright line, which means that alpha is read wrongly.
- Name files `<project>_<what>_v<nn>.mov`. A new version is a new file; swap it in on the timeline, and keep the last one.

## 4. Release package

`<project>/release/<yyyy-mm-dd>/` holds:

- the master, and one file per platform and language, named `<project>_<platform>_<language>_<width>x<height>.<ext>`;
- caption files, and a thumbnail per format, taken from a frame or made with `motion`;
- `release.md`: each file with length, size, codec, loudness and checksum (`shasum -a 256`), title and description per platform from the agreed draft, music and footage licenses, fonts, and what is still open.

Look at each finished file once more: first and last second, one frame of each graphic, the captions. Compare its measurements with the target; a file that differs is not done.

Then hand over: what to watch in full before publishing, and at which timecodes. Uploading and publishing are the person's steps.

## Rules

- The person approves the rough cut, the picture lock and the finished files. Do not run past those points without an answer.
- Independent jobs, such as several graphics, still run one after another: both applications have one open project. Measuring files and writing texts can run beside them.
- A step no script covers is `../references/computer-use/index.md`.
- Originals, camera files and earlier versions stay where they are. Nothing is overwritten or deleted without asking.
