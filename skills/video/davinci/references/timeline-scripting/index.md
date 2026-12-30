# Timeline scripting

Shapes that hold for most jobs. Method names follow the documented API; confirm each in the installed stubs before its first use, because arguments change between versions.

## Copy before a change

```python
src = project.GetCurrentTimeline()
name = src.GetName() + " - agent 1"
names = [project.GetTimelineByIndex(i).GetName() for i in range(1, project.GetTimelineCount() + 1)]
if name in names:
    raise RuntimeError(name + " exists; take the next number")
copy = src.DuplicateTimeline(name)
if copy is None or not project.SetCurrentTimeline(copy):
    raise RuntimeError("the timeline was not duplicated")
result = {"original": src.GetName(), "working_copy": copy.GetName()}
```

Every later script checks that the current timeline is the copy and stops when it is not: the person may have clicked another one.

## Frames and timecode

Three counts are easy to mix up:

- **Record frame:** a position on the timeline, starting at `GetStartFrame()`. A timeline that starts at 01:00:00:00 at 25 fps starts at frame 90000, not 0.
- **Marker frame:** counted from the start of the timeline, so record frame minus `GetStartFrame()`.
- **Source frame:** a position in the clip, counted in the clip's own frame rate.

The frame rate is a string such as `23.976`; 23.976 is 24000/1001 and 29.97 is 30000/1001. In drop-frame timecode numbers are skipped, so convert with a tested formula or let Resolve return the timecode. When a clip's rate differs from the timeline's, place one clip, read it back and only then place the rest.

## Read a track

```python
tl = project.GetCurrentTimeline()
result = [
    {"i": i, "name": it.GetName(), "start": it.GetStart(), "end": it.GetEnd(),
     "frames": it.GetDuration(), "left": it.GetLeftOffset()}
    for i, it in enumerate(tl.GetItemListInTrack("video", 1) or [], 1)
]
```

Address an item by its unique id once you have read it. Names repeat, and an index moves after every edit.

## Place clips

`MediaPool.AppendToTimeline` takes a list of dicts: `mediaPoolItem`, `startFrame`, `endFrame`, and optionally `recordFrame`, `trackIndex` and `mediaType`. Test on one clip whether the end frame is included. Check that as many items came back as you asked for, then read each one's position: Resolve moves or drops clips that collide.

## Grades and LUTs

Node numbers start at 1. A LUT path is relative to Resolve's LUT folder or absolute; refresh the LUT list after adding a file. Before you set a LUT on a node, read the one it has and note it, so that the change can be reversed.

## Render

Set the format and codec, then the settings, add the job and keep its id. Start with that id alone: a start without ids renders the person's whole queue. Poll the status until it is complete, cancelled or failed, and read the error text.
