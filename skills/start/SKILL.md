---
name: start
description: Set up this computer for the brand, connect the hub, show what waits. Use at the start, "what should I do today", or when a tool fails.
---

# Start

Read [how-we-work.md](references/how-we-work.md) first.

## The computer

1. Run `brand doctor`. When all is well, say so in one sentence and go to "What waits".
2. For each thing that is missing, say what it is for and how to get it, one at a time. Ask before you install anything. Resolve and After Effects matter only to someone who makes videos.
3. For videos, ask where the footage and the projects are and write it to `local.yaml`, which stays on this computer:

   ```yaml
   folders:
     footage: /Volumes/Drive/footage
     projects: 'D:\projects'
   ```

   Check with `git check-ignore local.yaml` that it is never saved for others. When it is not ignored, add it to `.gitignore`.

## The hub

1. Call `list_brands`. When it answers with this brand, the hub is connected.
2. When the server `views` is not there or wants a sign-in, the person signs in: in Claude Code with `/mcp`, then `views`; in Codex with `codex mcp login views`. The sign-in opens in their browser; never ask for a password or a code in the chat.
3. When `views` is missing from `.mcp.json` or `.codex/config.toml`, say that whoever looks after the brand has to add it.
4. When the brand is not in the list, the person needs an invitation from the owner of the brand.

## What waits

Look, then tell it in a short list, the most urgent first:

- `brand plan --days 14`: what is due and which events come.
- `brand vault list`: ideas and drafts that are not finished, and what is open in them.
- With the hub: `get_calendar` and `list_items` for posts that miss something, wait for approval or failed. `get_item` says what is missing.

Close with one suggestion: the next post that is due and what it needs.

For someone who is here for the first time, explain in a few sentences: they talk, you write; ideas become drafts, drafts go to the hub, and nothing goes out before a person approves it there. Then offer to take their first idea with `capture`.
