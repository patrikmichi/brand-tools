# Fusion

Build titles, graphics and composites as native Fusion nodes that the person can go on editing. Read `../references/fusion-scripting/index.md` first.

1. **Settle the design.** Text, start and duration, position, colors, fonts, what moves and why. Brand colors and fonts come from `design/kit.yaml`; never invent them. For more than one graphic, agree on one before making the rest.
2. **Look at the plate.** Take frames where the graphic starts, in its middle and where it ends: what must stay visible, and where the picture is busy or bright.
3. **Choose the smallest means:** a title Resolve ships with, then a Text+ title with changed inputs, then an own composition.
4. **Build in stages** and look after each: the static layout at its final position, then the motion, then the finish (shadow, glow, grain).
5. **Name every node** for what it does and put the values an editor changes (text, color, timing) on as few nodes as possible.
6. **Check** the first, middle, last and fastest frame, and the frames just outside the graphic, which must be clean.

Motion: ease in and out; enter in 8 to 15 frames and leave faster; leave text on screen long enough to read it twice; let one thing move at a time.

Tracking: run a tracker from a script only when the installed API documents it. Otherwise build the composition with the tracker in place, and give the person the point to track and the range.

Output: the clip and composition, the node names with their editable values, the frames, and the manual steps.
