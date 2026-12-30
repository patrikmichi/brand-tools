---
name: close-month
description: Look back at a month, collect results and write lessons for the next plan. Use for "how did January go", "what worked", "close the month".
---

# Close a month

Read [how-we-work.md](../start/references/how-we-work.md) once per session.

1. **Collect the numbers.** With the hub, `get_results` for the month. Without it, ask the person for an export or for the numbers of each post, with the day they were read. Save them as `vault/06-content-plan/results-<year-month>.yaml`:

   ```yaml
   month: 2027-01
   posts:
     - title: The title
       date: 2027-01-12
       network: instagram
       format: carousel
       pillar: the pillar
       topic: the topic
       hook: question
       cta: save
       link: "https://…"
       metrics: { reach: 1200, saves: 31, shares: null }
   ```

   `null` means not reported. Never turn it into a zero, never fill it with a guess.
2. **Compare the plan with what went out:** what was published, what was not and why. Only `published` in the hub or a link proves that something is out.
3. **Look for reasons:** `brand plan --results '<file>'` gives the medians by pillar and format. Compare posts of the same network and format and a similar age. By hook, topic and call to action, call a group under five posts too small to tell. Say what is seen and what is only a guess; one good post proves nothing.
4. **Ask the person** up to three questions: what felt right, what cost too much, what they want to try. Write down their answers as they said them.
5. **Write** `vault/06-content-plan/lessons-<year-month>.md`:

   - numbers, with their source and day
   - what worked and what did not, each with its evidence
   - the person's own words
   - at most three things to do differently, each concrete enough to check in a month
   - what moves on, with links

6. Texts that were not used stay where they are. A weak result says something about the post, not about the thought.

Show the lessons, let the person correct them, and offer `plan-month`.
