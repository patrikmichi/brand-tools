# Frame review

What a script reports and what the picture shows are two checks. Do both.

## Get frames

Write stills to `out/frames/<project>/` in the folder of the brand, given as an absolute path. Create the folder in Bash first; Resolve does not.

1. Search the API for a frame export (`ExportFrame`, `ExportCurrentFrameAsStill`, thumbnails) and use what the version has. Exporting the current frame depends on the playhead: move it, read it back, then export.
2. For a file on disk, use `ffmpeg -ss <time> -i <file> -frames:v 1 <out>.jpg`. A contact sheet of many frames costs less than single stills: `ffmpeg -i <file> -vf "fps=1/5,scale=320:-1,tile=5x4" -frames:v 1 <out>.jpg`.
3. Open the image. Check first that it is the frame you meant and newer than your change.

Give each frame a name with timeline, record frame and `before` or `after`. Delete the stills you made once the person has the result.

## Look for

- **Picture:** exposure, white balance, skin, focus, a tilted horizon, something at the edge of the frame.
- **Text:** spelling including accents, contrast on the brightest frame behind it, safe margins (5% of the frame, more at the bottom of a vertical video, where the app covers the picture), wrong font.
- **Composite:** hard or bright edges, wrong perspective, missing blur or grain, an element that slides against the scene.
- **Cut:** a flash frame, a jump, the same take twice.

## Do not claim

Stills show neither pace, sync, stutter nor sound. A model's view of color is approximate. Say what you looked at, and leave those to the person's own viewing.
