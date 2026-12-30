---
name: develop
description: Turn saved thoughts into ideas for a reader. Use for "develop this", "sort my notes", "what can we make of it". Not for the post itself.
---

# Develop

Read [how-we-work.md](../start/references/how-we-work.md) once per session, and `strategy/audience.md` and `strategy/strategy.md` before the first idea.

An idea is ready to write when a stranger to the author has a reason to read it.

1. **Find the material.** Take the note the person names, or list `00-inbox` and `01-raw-ideas` with `brand vault list` and let them choose. Read the whole note and what links to it.
2. **Separate the thoughts.** One note can hold several. Each that stands on its own becomes an idea of its own; a fragment stays in the note. When an idea with the same meaning for the reader is there already, add to that one.
3. **Find the reader** for each thought:
   - **Situation:** a moment in their life or work in which this matters. Concrete enough to picture.
   - **Tension:** what they want, doubt or cannot name in that moment.
   - **Takeaway:** the one thing they see differently or can do afterwards, in one plain sentence.
   - **Evidence:** what the author really lived, did or knows that carries it, and where it says so. Nothing there means it stays open.
4. **Ask only what is missing.** The angle is your work. A missing fact or meaning is one precise question that names the idea and the gap.
5. **Write the idea** as a new note in `vault/02-developed-ideas/`:

   ```markdown
   ---
   pillar: one of strategy/strategy.md
   topic: one of strategy/topics.yaml
   ---

   # The takeaway in a few words

   From [the note](../01-raw-ideas/name.md)

   - **Situation:**
   - **Tension:**
   - **Takeaway:**
   - **Evidence:**

   ## Ways to tell it

   Two or three angles, each with the format it suits. The strongest first, and why.
   ```

6. **Move the source** out of the inbox with `brand vault move '<file>' 01-raw-ideas`. Its words stay as they are.

Tell the person each idea in one sentence, which one is strongest and why, and what is still open. When a thought does not fit the strategy, say so and leave the choice to them. Offer `write`.
