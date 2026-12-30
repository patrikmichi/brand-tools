# Fusion scripting

A Fusion composition belongs to a clip on the timeline. Get it from the item, or insert a Fusion title or composition at the playhead first; look up both in the installed API.

## Build

```python
tl = project.GetCurrentTimeline()
item = tl.GetCurrentVideoItem()
if item is None or item.GetFusionCompCount() == 0:
    raise RuntimeError("put the playhead on a clip that has a Fusion composition")
comp = item.GetFusionCompByIndex(1)
comp.Lock()
try:
    text = comp.AddTool("TextPlus", -32768, -32768)
    text.SetAttrs({"TOOLS_Name": "Headline"})
    text.SetInput("StyledText", "Hello")
finally:
    comp.Unlock()
result = [t.GetAttrs("TOOLS_Name") for t in comp.GetToolList(False).values()]
```

- `Lock` keeps dialogs and redraws away; always unlock in `finally`.
- Find an input's id by listing the inputs of a tool you added, never by guessing from its label in the Inspector.
- A new node is not connected. Connect it, then make sure that `MediaOut` still receives the picture: an unconnected `MediaOut` renders black.
- Positions are 0 to 1 across the frame with the origin at the bottom left, and 0.5, 0.5 is the middle. Sizes are relative to the frame's width, so check a vertical format on its own.
- Composition time starts at the composition's own start, not at the timeline's. Read its range before you set keys.

## Animate

An input needs an animation spline (`BezierSpline`) before it can hold keys at different times; setting a value at a time without one changes the whole input. Set the keys, read the value back at the start, the middle and the end, then look at those frames. Straight keys look mechanical: ease them, or drive the value with an expression where it follows another one.

## Typical graphs

| Graphic | Graph |
|---|---|
| Title over picture | `MediaIn` → `Merge` background; `TextPlus` → `Merge` foreground → `MediaOut` |
| Lower third | `Background` with a `RectangleMask` → `Merge` with the text → `Transform` for the motion → `Merge` over the picture |
| Reveal behind an edge | the text through a mask that stays still while the text moves |
| Element fixed to the scene | tracker or camera solve on the plate, the element following it, then grain and blur to match |

Fonts: use only families that Resolve lists. A missing font is replaced without an error, so look at the frame.
