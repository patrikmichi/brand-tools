# Motion

Build titles and animated graphics as layers that the person can go on editing. Read `../references/motion/index.md` first.

1. **Settle the design:** text, frame size, frame rate, length, colors, fonts, what moves and why, and whether it lies over footage (then it needs a transparent background). Brand colors and fonts come from `design/kit.yaml`; never invent them. The frame rate is that of the timeline it goes into.
2. **Check the fonts** with `mcp__aftereffects__find`. A font that is missing here is a question for the person, not a reason to take another.
3. **Set up** one composition per graphic, named for what it is. Import the footage it lies over as a guide only, and take it out before rendering.
4. **Lay out the final state** first, without motion, and look at it at full size. Several graphics: agree on one before you build the rest.
5. **Animate** from that state: the keys of the resting pose stay where the layout is. Parent layers that move together to one null, and name each layer for what it does.
6. **Look at the motion** in 8 to 12 frames spread over each move, then at the first, the last and the resting frame.
7. **Save**, run `mcp__aftereffects__check`, then `render`.

Output: the working copy, the compositions with size, rate and length, which layers hold the editable text and colors, the frames, and what the person has to judge by playing it.
