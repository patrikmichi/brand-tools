# Audio

Make speech clear, the levels even and the loudness right for the target.

1. **Inventory** the audio tracks: what each holds, channels, sample rate, clips without sound, two microphones of the same voice. Measure each source with `ffmpeg -af ebur128` and `astats`; note clipping, hum and noise. A clipped recording cannot be repaired here: say so.
2. **Sort** by track: speech, music, effects, ambience. Keep one voice on one track.
3. **Clean the cuts:** a short fade of 2 to 5 frames at each cut in speech, room tone where silence would drop out.
4. **Balance by clip:** speech first, to one level; then music 15 to 20 dB under it, lower where someone speaks; then effects. Use clip volume, fades and normalisation from the installed API, on the copied timeline.
5. **Repair** (voice isolation, noise, EQ, compression): use what the API offers on a clip. Track plugins, buses and automation are Fairlight work without a script: computer use (`../references/computer-use/index.md`) or the person, with the settings you propose.
6. **Render the audio alone** for a check, and measure it: integrated loudness, true peak, silence, both channels present. Web and social: about -14 LUFS with a true peak of at most -1 dBTP. Broadcast in the EU: -23 LUFS. A platform's own number goes first.
7. **Correct** by the difference and measure again.

You cannot hear. Say what you measured, and leave clarity, music choice, sync and taste to the person's ears, with the timecodes worth listening to.

Output: the levels before and after, what changed on which clips, and the manual steps.

Music and effects need a license the person names. Never put in a track whose rights are unknown.
