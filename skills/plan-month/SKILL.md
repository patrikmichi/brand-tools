---
name: plan-month
description: Plan a month of content and prepare its drafts. Use for "plan February", "what do we post next month". For what is due now use start.
---

# Plan a month

Read [how-we-work.md](../start/references/how-we-work.md) once per session. The plan lives in `vault/06-content-plan/<year-month>.md`. When it is there, go on where it stopped.

1. **What is wanted:** `brand plan --from <first day> --days <days of the month>` gives the slots of `strategy/publishing.yaml` with pillar and format, and coming events. When the plan is not active, say so and ask before you go on.
2. **What was learned:** the note `vault/06-content-plan/lessons-<last month>.md`. When it is missing, offer `close-month` first.
3. **What moves outside:** with the hub, `get_trends` for topics, posts that broke out and events. Say the numbers behind a direction, and leave out what has not enough data. A trend is a reason to choose between ideas of the brand, not to invent one.
4. **What is there:** go through all stages of `vault/`, not only the last notes. A thought with a note, an idea and a draft counts once, at its latest stage.
5. **Fill the slots** in this order: finished texts without a date, drafts, developed ideas, raw thoughts. Each slot gets its own takeaway for the reader; the same thought in another format or other words counts as a repetition. Put events first and spread pillars, hooks and calls to action.
6. **Name the gaps.** For an empty slot say which reader and which situation is missing, and ask one precise question that could fill it. An empty slot is better than a filler.
7. **Write the plan:**

   ```markdown
   # February 2027

   | Date | Time | Format | Pillar | Reader and takeaway | Source | Stands |
   |---|---|---|---|---|---|---|

   ## Open

   ## Not this month
   ```

   `Source` links the note, `Stands` is the word for its state.
8. **Show it and wait.** The person agrees to the plan, not to texts that do not exist yet.
9. **Prepare the drafts** with `write`, one by one, the nearest date first, and keep `Stands` current. Say how many of the slots are ready and what is open in the others.

When the hub is connected and the person wants the others to see the plan, create an item for each slot with `save_item`; it can start without a text. Write the item's id into the plan, so that it is changed later and not created again.

Changing the rhythm itself means changing `strategy/publishing.yaml`: show the difference, and do it only when the person agrees.
