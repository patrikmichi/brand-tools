# Deliver

Render a finished timeline and prove that the file is right.

1. **Settle the target:** platform, resolution, frame rate, codec, audio, file name, folder. Look up the platform's limits of today, they change. Prefer a render preset the project already has.
2. **Check the timeline:** offline media, gaps, disabled clips, items under 5 frames, missing LUTs or fonts, and markers that say something is unfinished. Report what you find before rendering.
3. **Check the target:** the folder exists, the disk has room, and no file of that name is there. Never overwrite one without asking.
4. **Add the job** and read its settings back. Leave the other jobs of the queue alone.
5. **Render only this job** by its id, then poll its status in separate calls. For a timeline over 10 minutes, render a short range first and check that.
6. **Verify the file** with `ffprobe`: duration to the frame, resolution, frame rate, codec, color tags, audio channels and rate. Then run `ffmpeg` with `blackdetect`, `silencedetect` and `ebur128`, and look at frames from the start, middle and end.

Output: the file's path, size and measured properties next to the target, and anything that differs.

`ffmpeg` and `ffprobe` are programs of their own: when they are missing, say which checks did not run. Publishing the file is the person's step.
