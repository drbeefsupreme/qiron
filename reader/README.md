# Chiron Reader

Start this on the **laptop at the camera**. Leave the Pi running the existing Qiron booth. The v4 flash pack works as it is. No SD card, Pi update or reflash is required.

## First take

1. In the extracted folder or repository root, run `./start-chiron`. Leave the terminal open. The browser opens at [127.0.0.1:4317](http://127.0.0.1:4317/). Use a current Chrome, Chromium or Firefox on x86-64 Linux with Python 3.10 or newer. The kit includes the English speech model. From source, first launch downloads two checksum-verified files.
2. **Run demo** plays a short knot script silently on a timer. It cannot drive the LEDs. Press **Home** to rewind.
3. Click **Auto cues**. For explicit direction select **Wait for “Chiron, next slide”**. The reader stops at each spoken instruction. For automatic changes leave **Auto cues** on and just read the narration.
4. Click **Start listening**, allow the mic and say “Look at this knot.” The green word is next. Pause for a beat, say **“Chiron, next slide”**, then pause again. Look for the new scene and cue number. Press **Space** to stop listening. Use the gear for input selection, text position and demo speed. The laptop mic can do this while you record separately on the DJI.
5. Click the script title to paste a new take, open a UTF-8 `.txt` or Markdown file, or change cues. **Use script** saves the latest script in this browser on this port. **Export** keeps a separate file. To quit, stop listening and press Ctrl+C in the terminal.

## On set

Choose a starting cue, then **Connect Pi**. Use `chyron.local:4000` or the Pi’s LAN IP and operator password. This uses Qiron’s HTTP Basic login on your local network. Only use a trusted network. The password stays in the local reader process while connected. The laptop sends scene commands to the Pi. The audio and script stay on the laptop.

**Arm & send** immediately sends the selected scene. A card without a prior scene leaves the current output alone. Watch for **On panel**. Clicking another cue, speaking a command or crossing a cue in Auto mode can now change the LEDs. **Disarm** leaves the last scene playing. Stopping the mic alone keeps manual controls live. Disarm before editing the script.

Say each command on its own with a short silence on both sides. A command waits for a completed utterance. Only use the spoken advance at an automatic boundary if you intend to skip another cue.

| Say | Result |
| --- | --- |
| Chiron, next slide | Jump to the next passage and scene |
| Chiron, go back | Pick up at the previous cue |
| Chiron, repeat cue | Start this passage and its animation over |
| Chiron, again | Restart just the animation |
| Chiron, freeze | Hold the scene selection while the text continues and the GIF loops |
| Chiron, follow | Release hold and show the scene for the current passage |
| Chiron, blackout | Switch to black and hold until Follow |
| Chiron, melt | Apply 70% melt to the current scene |
| Chiron, reset | Clear melt and hue |

While armed, melt and reset change the preset on the Pi just like the designer’s live effects. A frozen selection can still receive effects. If a cue is missed, wait a beat and repeat it. You can also click a cue, click a word or press the arrow keys. A spoken correction may move the text back without repeating a scene. Use a deliberate pickup to re-cue it.

**F** enters or leaves full-screen reading. **M** mirrors the text for glass. **+** and **−** resize it. **H** toggles hold. **R** restarts the animation. **E** edits the script while disarmed. **D** starts or stops the demo. **?** opens the guide.

## Write a script

Place the cursor on a line and choose a scene from the editor. Inserting on a cue line replaces it. You can also type cue tags directly. Scene keys match the Qiron math catalog. Use `beef` for Dr. Beef Supreme. Saved designer scenes appear after connecting. Lines entirely in square brackets are silent. Three dashes on their own line start a new passage with the previous visual.

    [CHIRON knot]
    Look at this knot.

    [Pause for the close-up]
    [CHIRON lasagna]
    Now let the knot move.
    ---
    This is still the same scene.

Leave the spoken command out of the file. The reader inserts it on screen in spoken mode. Write out numbers, abbreviations or unusual names as you say them if recognition stalls. The matcher follows nearby words and tolerates brief improvisation. For a long skip, click a word to resume there.

## Speech engines

**Built-in** is the default. It uses the word segmentation, card handling and matcher from [Vocal Teleprompter v1.9.0](https://github.com/FaureGalliard/vocal-teleprompter/tree/v1.9.0) with a local Vosk decoder, script vocabulary and Chiron commands. No account, Wispr Flow, dictation shortcut or internet connection is needed in the kit. The app does not record audio. The gear shows the most recent recognition for troubleshooting.

**Vocal Teleprompter desktop** is optional. Install Vocal Teleprompter 1.9, enable its AI connector, choose English and Voice mode, and select its mic. Launch the reader after installation. If necessary, set `VOCAL_TELEPROMPTER` to the executable path. Select the desktop engine in the gear. On start the reader uses the app’s local stdio MCP connector. If the script differs, it opens a new script in Vocal’s library with just the spoken cards. It follows Vocal’s word position and stops its session when you stop here. No AI service is involved. The browser mic remains open for Chiron commands. Select the intended device in both apps. Pickups in this mode go to the beginning of the chosen passage. If your audio driver cannot share a microphone, select Built-in.

## Recovery and verification

The reader checks the installed flash layers before arming. Red cues need a different scene or pack. It refuses unsent drafts and uses the Pi’s revision and readiness checks before taking a prepared scene. If the Pi disconnects or the designer changes the draft, check the booth and physical display, then reconnect or re-arm. The reader never retries an uncertain take automatically. In-flight changes can still reach the panel. The animated preview is a local rendering. Custom scenes can show math, Dr. Beef and text layers while armed. Market and live audience widgets are outside this preview.

From the repository, run `node --test test/reader/*.test.mjs` for script and matching tests, and `python3 test/e2e/reader.py` for the Chromium and simulated-panel rehearsal with the booth dependencies installed. The latter accepts `READER_TEST_WAV` for a synthetic microphone take. Run `python3 reader/pack.py tmp/new-reader-kit` after downloading the speech runtime to make an offline archive and a static rehearsal.

## Credits

The upstream Vocal Teleprompter word matcher, segmenter and cards were converted from TypeScript to JavaScript and combined in `reader/ui/vocal.mjs`. The vocabulary builder follows its three-word phrase strategy. Copyright © 2026 Angel Gabriel Crispin Valdivia. MIT terms are in `reader/ui/Vocal-LICENSE.txt`.

The Linux kit redistributes the unmodified [Vosk API 0.3.45](https://pypi.org/project/vosk/0.3.45/) native library and [small US English 0.15 model](https://alphacephei.com/vosk/models) from Alpha Cephei under Apache 2.0. See `reader/Apache-2.0.txt`. Space Grotesk and JetBrains Mono use the OFL licenses included beside the fonts.
