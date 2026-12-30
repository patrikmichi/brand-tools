# Color

Apply and compare looks. The scripting API sets LUTs, CDL values and saved grades on existing nodes. It cannot add or connect nodes, draw windows, set curves or qualifiers, or track: name those steps for the person to do on the Color page.

1. **Read the pipeline.** Project color science, timeline and output color space, and per clip the camera, the input color space and the LUTs already in its nodes. A log clip needs exactly one conversion to the working space; report a missing or doubled one before you grade.
2. **Get the look.** The look of the brand is `look` in `design/kit.yaml`, a saved `.drx` grade or a LUT. Without one, ask for a reference picture or a clip that already looks right.
3. **Take before frames** of a representative set: each camera, each light, one face.
4. **Apply** on the copied timeline to one clip first. Look, then apply to the clips of the same camera and light. Do not replace a grade the person made without asking.
5. **Match.** Compare neighbouring shots side by side: exposure, white balance, skin, saturation, in that order.
6. **Take after frames** of the same set and compare them with the before frames.

Output: what was applied to which clips, the before and after frames, clips that still do not match, and the manual steps.

A frame seen by a model shows direction, not accuracy: the person decides a final grade on a calibrated display with scopes.
