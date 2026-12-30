# Motion

## Timing

| Move | Length at 25 fps |
|---|---|
| small element enters | 8 to 12 frames |
| large element or whole panel enters | 12 to 20 frames |
| leaves | two thirds of its way in |
| between two parts of one graphic | 2 to 4 frames apart |

Text stays long enough to read it twice. A lower third stands for at least 3 seconds.

## Ease

- What enters slows down into its place: ease `{"before": 80, "after": 33}` on the resting key. What leaves speeds up: a high `after` on its first key.
- Linear is for things that never rest: scrolls, clocks, slow camera drift.
- Opacity needs little ease. Position and scale carry the feeling.
- The server keeps motion paths straight. Ask for `curved` only when the path should bend.
- Overshoot at most once per graphic, 3 to 6 percent, and never on text that must be read.

## Craft

- Move one thing the eye should follow; let the rest support it.
- Animate a null with everything parented to it before you animate ten layers.
- Prefer a mask, a matte or `trim` on a line to a plain fade: it says where the thing comes from.
- Motion blur on for fast moves: the switch on the layer (`set_layer`) and on the composition (`set_comp`).
- Set the anchor point before scale or rotation; moving it later moves the picture.
- Keep text and logos inside 5 percent of the frame, more at the bottom of a vertical video.

## Expressions that help

- Loop: `loopOut("cycle")` on a property with keys.
- Drift: `wiggle(0.5, 8)`; a low frequency, or it looks nervous.
- A box that follows its text, on the size of the rectangle: `const r = thisComp.layer("Name").sourceRectAtTime(time, false); [r.width + 80, r.height + 40]`.
