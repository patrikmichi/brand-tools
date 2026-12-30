---
name: visuals
description: Make the pictures of a post, carousel, story, cover, thumbnail or newsletter header. Use for "make the graphics", "design". Moving pictures are video.
---

# Visuals

Read [how-we-work.md](../start/references/how-we-work.md) once per session, then `design/design.md`. The templates and their fields: [templates.md](references/templates.md). The rules of layout: [layout-rules.md](references/layout-rules.md).

1. **Take the text from the draft.** Its `slides` (for a Reel its `cover`) name a template and bring the words. When a word does not fit, change it in the draft together with the person, not only in the picture.
2. **Choose the template by what the slide does,** not for variety. One key word in a title.
3. **Photos** come from the brand: beside the draft, or `design/images/`. Look at a photo before you use it. When there is none, the brand's own ground stands in. Ask before you make a picture with AI; never make one that shows a real person, place or product as if it were a photo of it.
4. **Draw:** `brand render '<draft>' --out out/<short-name>`. For other sizes write a list of posts, each with a `format` of `visuals/formats.yaml`, and render that file. The header of a newsletter is made this way, because its text is a note ([formats.md](../write/references/formats.md)).
5. **Open every picture and look at it:** is all of it readable at the size of a phone, is the first slide clear by itself, is anything cut, too close, twice or misspelt, does it belong to this brand? Correct and draw again.
6. **Show them** to the person in order, with what you chose and why.
7. **Note for each picture** its alt text (what is seen and why it matters, in one sentence, in the language of the post), where the photo comes from (own, licensed, stock, made by AI) and until when it may be used. The hub asks for it.

`brand preview` makes one page with all samples of the brand, for judging the look as a whole.

A new template goes to `visuals/templates/` of this brand and is code: say so, make it only when no shared one does the job, and use the values of the kit, no colors or fonts of its own. Colors, type and logo change in `design/kit.yaml` and only when the person asks; `brand check` then shows what no longer fits.
