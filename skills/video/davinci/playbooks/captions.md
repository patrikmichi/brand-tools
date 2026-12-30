# Captions

Make subtitles that are right word for word, readable and in the form the target takes.

1. **Settle** languages, burned in or as a file, format (`.srt`, `.vtt`), look, and the platform's limits.
2. **Transcribe** from the finished cut, never from the raw clips: search the installed API for subtitles from audio and for transcription. Ask before a long run. When Resolve cannot do the language, ask the person for a transcript; do not write what you did not get from speech.
3. **Correct** against the script, the brand's spelling and the names the person gives. List the words you are unsure of with their timecodes. Never smooth over what was said.
4. **Break the lines:** at most 2 lines of 42 characters, 32 on a vertical video; 1 to 6 seconds; at most 17 characters a second; breaks at phrases, not after an article or a preposition; no caption across a cut to another speaker.
5. **Translate** only when asked, from the corrected original, with the same timing. Mark it as a machine translation until a person has read it.
6. **Put them in:** import the file into the copied timeline as a subtitle track, or build the burned-in style with `./fusion.md`. Keep a caption file even when the text is burned in.
7. **Check:** no overlaps, no gap under 2 frames, the first and last caption against the speech, accents, and frames where the picture behind the text is brightest and where a lower third stands.

Output: the caption files, one per language, the track or style, the uncertain words, and what a speaker of the language has to read.
