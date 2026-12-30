---
name: send
description: Send a text, files and a date to the hub and get the link for approval. Use for "send it", "schedule this", "ready for approval". Never publishes.
---

# Send

Read [how-we-work.md](../start/references/how-we-work.md) once per session. This needs the hub. When it is not connected, prepare all files, name them for the person, and stop.

The text, the files and the date can come on different days. Send what is there and say what is missing.

1. **Check:** `brand draft '<file>'` (for a newsletter the list under "Newsletter" in [formats.md](../write/references/formats.md) by hand), no open places, the person agreed to this text, the pictures were looked at.
2. **The item.** Look with `list_items` whether it is there already. Read it with `get_item` before a change and pass its `version`. When the hub has a newer text than the folder, show both and ask which one holds. When it is already approved or scheduled, say that a change makes the approval void, and wait for a yes.
3. **`save_item`** with title, format, pillar, language, channels, text for each channel, tags of the draft, date and time, and the path of the draft. Take the date from the plan or ask; say it back with the weekday and the time zone of the brand. When the answer says that the version changed, read again and compare; never send over another person's change.
4. **Files,** up to 20 at once:
   - Take their size and SHA-256: `node -e "const f=require('fs');for(const p of process.argv.slice(1))console.log(p,f.statSync(p).size,require('crypto').createHash('sha256').update(f.readFileSync(p)).digest('hex'))" '<file>' '<file>'`. For a video, use `shasum -a 256 '<file>'` or on Windows, in PowerShell, `certutil -hashfile '<file>' SHA256`.
   - `create_uploads` returns an address for each. Write them to `out/upload-<short-name>.json` as [upload-plan.md](references/upload-plan.md) describes, and run `brand upload` with it. The addresses are secret and last 15 minutes: do not show them. After a stop, run it again; when they ran out, ask for new ones into the same file.
   - `finish_uploads`, with what the command printed when it asks for the parts.
   - `attach_assets`: order and role (`slide`, `video`, `cover`, `header`), alt text, where it comes from, until when it may be used, and whether AI made it.
   - When the files are elsewhere or the command cannot run, `create_upload_page` gives a page on which the person drops them.
5. **Read it back** with `get_item`: text, order, date, and what is still missing. Get what you can and ask for the rest.
6. **`request_approval`** when nothing is missing and the person wants it, up to 20 items together. Give the link and the summary: what, where, when. The link holds for 24 hours.

Then stop. The person opens the link, looks and presses the button. Do not open it for them in a browser, and do not wait for it. Say `sent and waiting for approval`, never `published`. When they come back, `get_item` tells what happened; after a failure, say the reason and what mends it.

A newsletter goes the same way: the text is the note without its header, `subject` and `preview` go along, the tags come from its header, and its picture has the role `header`. Where the hub only prepares an issue, the person posts it and saves its link there.
