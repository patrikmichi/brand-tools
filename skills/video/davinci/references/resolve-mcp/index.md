# Resolve's MCP server

DaVinci Resolve Studio 21.1 and later ships its own MCP server; the free edition has none. It exposes the scripting API of the installed version, so that version's documentation decides, not memory: methods are added and changed in point releases.

| Tool | Use |
|---|---|
| `mcp__davinci_resolve__get_resolve_status` | whether Resolve runs and can be reached |
| `mcp__davinci_resolve__launch_resolve` | start it; waits up to a minute |
| `mcp__davinci_resolve__get_whats_new` | the API changes since a version; read it once per session |
| `mcp__davinci_resolve__search_scripting_api` | a regular expression over types, methods and constants |
| `mcp__davinci_resolve__get_scripting_api` | the typed stubs; ask for one type or the outline, the whole is long |
| `mcp__davinci_resolve__get_scripting_docs` | the scripting README and the DCTL reference, by section |
| `mcp__davinci_resolve__run_script` | run Python in Resolve |
| `mcp__davinci_resolve__list_luts`, `mcp__davinci_resolve__generate_lut` | list the LUTs; write a `.cube` below `LUT/MCP` |

The server has more tools: a script tool without the sandbox, and tools that delete LUTs and DCTLs. Do not use them. If a job seems to need one, tell the person what and why.

## run_script

- `resolve` and `project` are given. Set `result` to a plain dict or list to return data; `print` is captured.
- The default limit is 10 seconds and the most is 60 per call. Split long work. Start a render or an analysis in one call and poll it in the next.
- Files, network and other programs are blocked inside the script. Resolve itself still reads and writes the paths you pass to its API, so pass absolute ones.
- **The sandbox does not protect the project.** A script can delete clips and overwrite grades.
- Look up each method before its first use in a session: name, arguments, return value.
- Methods report failure by returning `None`, `False` or an empty list, not by raising. Check each result and raise with the name of the step.
- A script that failed halfway has changed something. Read the state again before you retry.

```python
tl = project.GetCurrentTimeline()
if tl is None:
    raise RuntimeError("no timeline is open")
result = {
    "version": resolve.GetVersionString(),
    "project": project.GetName(),
    "timeline": tl.GetName(),
    "fps": tl.GetSetting("timelineFrameRate"),
    "start_frame": tl.GetStartFrame(),
    "end_frame": tl.GetEndFrame(),
    "video_tracks": tl.GetTrackCount("video"),
    "audio_tracks": tl.GetTrackCount("audio"),
}
```

## What the API cannot do

As of 21.1; search the installed API before you rely on a line of this list.

- Color: add, delete or connect nodes, curves, qualifiers, windows, tracking.
- Fairlight: bus routing, plugin parameters, automation. Clip volume, pan, fades and normalisation work.
- Undo: do not count on one step undoing a script. The copied timeline is the way back.

## When it does not connect

- The menu File > Setup AI Assistants is missing: this is the free edition or older than 21.1.
- The server runs but Resolve cannot be reached: open a project, and set Preferences > System > General > External scripting to Local, never Network.
- Only one program can hold the connection well: close other sessions that use Resolve.
