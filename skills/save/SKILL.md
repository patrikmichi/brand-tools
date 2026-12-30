---
name: save
description: Save the work of this brand safely so that others have it too. Use for "save", "keep this", or when a piece of work is finished. Does not publish.
---

# Save

Read [how-we-work.md](../start/references/how-we-work.md) once per session. To the person this is "saving"; the steps below are yours, without their names.

Saving keeps a version for the people of this brand. It approves nothing and posts nothing. Drafts may be saved.

1. **Look:** `git status --short` and `git diff`. When a merge is unfinished or files are staged already, find out why first. Tell the person in a sentence or two what will be saved. Changes that neither of you made here are named and left out until they say.
2. **Leave out, always:**
   - `local.yaml`, `.env` and similar, anything in `out/`, plans of uploads
   - passwords, keys, tokens, signed addresses, also inside a note or a settings file: read the difference for them
   - footage, project files and anything above 20 MB; they stay on the person's drive

   When `local.yaml` is known to git already, stop it with `git rm --cached local.yaml` and add it to `.gitignore`. When a secret was saved earlier, say that it has to be changed where it was made.
3. **Check:** `brand check`. A problem in what is being saved is mended or named. Work that is not finished can still be saved.
4. **Save:** `git add -- <each file by name>`, look at `git diff --cached --stat`, then `git commit -m "<what changed, in plain words>"`. When git asks who is saving, ask for the name and the e-mail and set them for this folder only.
5. **Fetch the work of the others:** `git pull --no-rebase --no-edit`. When both changed the same place, show the two versions as text, without marks, and ask which holds or how to join them. Never decide it silently. When that cannot be settled now, `git merge --abort`; the person's work stays saved on this computer.
6. **Send:** `git push`. When it is refused because something new came, repeat step 5. When it is refused for another reason, stop.
7. **Make sure:** after `git fetch`, `git status -sb` shows nothing ahead. Say either "saved, the others have it" or "saved only on this computer", with the reason and what helps.

Never, whatever happens: a forced push, `reset --hard`, `rebase`, `commit --amend`, `clean`, `stash`, throwing away a changed file, skipping a check, another remote or branch, or a change of who can see the repository.

When `brand.yaml`, `strategy/` or `design/kit.yaml` changed and the hub is connected, offer to pass name, colors, plan, topics and calendar on with `sync_brand`.
