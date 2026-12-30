---
name: update
description: Get the newest work of the others and the newest version of the brand's tools and skills. Use for "update", "get the latest", or an outdated tool.
---

# Update

Read [how-we-work.md](../start/references/how-we-work.md) once per session.

1. **Save first.** When something is not saved, do the steps of `save`; nothing of the person may get lost.
2. **The work of the others:** `git pull --no-rebase --no-edit`. For two versions of one place do as `save` says. Tell what is new in a few words: which texts, from whom.
3. **The tools:** `brand update` writes the shared skills of the installed version. It never touches skills of the brand itself or a file that someone changed by hand; those it lists.
4. **A newer version:** the command prints how to install one. Say that it installs a program, ask, run that line, then `brand update` again. When the command says that the brand already uses a newer version than this computer, do the same.
5. **Files changed by hand:** for each one listed, tell what differs from the version of the tools, whose place the command prints. The person chooses:
   - keep it: nothing to do, it will be listed again next time
   - take the new one: move the changed file out of the skills folders, for example to `out/`, and run `brand update` again
   - both: put the brand's own rule into `writing/writing.md` or into a skill with a name of its own, then take the new one
   When the command says that `.brand-tools.json` cannot be read, bring its last good version back: find it with `git log --oneline -- .brand-tools.json`, then `git restore --source '<version>' -- .brand-tools.json`, and run `brand update` again. Do not delete it: without it, old files look like files changed by hand and are not renewed.
6. **Check:** `brand check` and `brand doctor`. Name what a new version asks for.
7. **Save** the result with `save`, and ask the person to open a new conversation, because this one still works with the old skills.
