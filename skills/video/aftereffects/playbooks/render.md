# Render

1. **Settle the target.** Into Resolve or another edit: QuickTime, ProRes 4444 when it needs transparency, ProRes 422 HQ when it does not. Finished on its own: what the platform asks for today; look it up.
2. **Check:** `mcp__aftereffects__check` returns nothing missing and no failing expression; no guide footage is left visible; the length is right.
3. **Pick the output template** with `mcp__aftereffects__find`, kind `templates`. Template names differ by version and language, so never guess one. Take one with alpha for ProRes 4444. When none fits, the person makes one in Edit > Templates > Output Module, or you do it with computer use.
4. **Save**, then `mcp__aftereffects__render` to a new file. Try a new template on 10 to 25 frames first.
5. **Poll** `mcp__aftereffects__render_status` in separate calls, with a wait between them that fits the length. After `failed`, read the end of the log before you try again.
6. **Verify** the file with `ffprobe`: size, rate, number of frames, codec, and a pixel format with alpha (`yuva…`) when it needs one. Look at frames, a transparent one over a color. Without `ffprobe`, say which checks did not run.

Output: the file, its measured properties next to the target, and where it goes next: `../../davinci/playbooks/edit.md` imports it.
