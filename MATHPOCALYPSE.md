# It’s the Mathpocalypse · QYRON shoot guide

## Record without an SD card

The **mathflash** image is for a Teensy 4.1 driving the 128 × 96 SmartLED Shield V5. Its v4 set holds 52 shots, including all 20 portrait stills, plus the seven overlays and Dr. Beef Supreme. The other Too Late Show GIFs and the two photo splices stay on the Pi and in the repository. No SD reader, card or build tools are needed for this edition.

On a Raspberry Pi 4 with 64-bit Bullseye, extract the flash kit into its own directory. Stop the running controller first. Leave the Teensy connected by USB. The next command **replaces the Teensy firmware**. Tap the board’s Program button once when the loader says it is waiting. Keep power connected through programming and reboot.

```sh
./flash-show v4 && ./start-mathpocalypse
```

Set a booth password when prompted. Open [the scene designer](http://chyron.local:4000/mathpocalypse?shoot) as `beef`. Wait for **Flash connected**. If the panel is offline, the preview still works. On a fresh draft, load the opening or select another scene, then press **Alt+Enter** to send it. **R** restarts a live loop for the next take. Subsequent sessions only need `./start-mathpocalypse`. The default show file is `~/.local/share/qiron/mathpocalypse.etf`. The launcher honours a custom `SHOW_FILE`.

**V4** lists 32 shots in recording order, grouped by scene start time. **All** includes the extra portraits and Skein lasagna. Find Dr. Beef under **Add layer → Booth**. **Gags** includes the new props. The page filters the scene and layer lists using the board’s actual inventory. A saved shot with missing layers stays on disk. Choose an available scene if the previous live shot cannot be restored.

| Scene | Choose | Timing on the panel |
| --- | --- | --- |
| 06:12 | Moving the line | April 16 clears, then the rule slides right. Put a finger halfway down the right edge around four seconds in. |
| 07:36 | Medal glasses | Two medals become mirrored lenses. Hold for the glint. |
| 09:02 | 668 × 668 | Individual signs pull back to the square, followed by repeated copies. |
| 10:27 | A month from now | The date rolls from August 12 to September 8 under a fixed caption. |
| 12:54 | Ten questions | The dollar sign disappears about three seconds in. A cursor takes its place. |
| 15:27 | The hiring committee | Twenty faces pass in birth order, from 960 ms down to 120 ms. The chip, fan and racks finish a 7.64 s loop. |

The square uses the [published order-668 matrix](https://github.com/nreff/hadamard-search/blob/30afdda2a8ecfcc9733e26f979a1c5af36e73975/fixtures/known/hm-668/matrix.txt). The close-up shows literal signs. At smaller scales one pixel represents a block of entries. Keep the full-size photograph, primary-source documents and paper diagrams in the edit.

### Swap sets between shoots

Stop the controller before a write. Every set includes the 20 portraits, Dr. Beef, the knot, blackout and mixer overlays. The Pi can repackage catalog shots locally. The six named sets are `v4`, `topology`, `analysis`, `numbers`, `algebra` and `geometry`.

```sh
./flash-show list
./flash-show check custom lasagna tori faces shades
./flash-show custom lasagna tori faces shades && ./start-mathpocalypse
```

The first two commands only inspect the selection. The last prepares a new image, opens the USB loader and starts the booth after a successful write. Tap Program once per write. An oversized or unknown selection fails before the loader runs. For one change, try `./flash-show check v4 --swap medals tori`. Repeating the command without `check` writes the new selection. Each swap starts from the named pack. Repeat `--swap OLD NEW` in the same command to make several edits. **All** opens on a modified selection and **V4** keeps the available script cues in order.

To return, run `./flash-show v4 && ./start-mathpocalypse`. For the previous Too Late Show firmware and show file use `./flash-show too-late && ./start-booth`. The kit also contains the standard layered + SD image at `hardware/qyron-teensy41.hex`.

If the USB loader reports a permissions problem, stop it, check the device permissions and retry. For a one-off v4 load, run `sudo ./hardware/loader/teensy_loader_cli --mcu=TEENSY41 -w -v hardware/qyron-mathflash.hex`, then start the controller as your usual user. Use `QYRON_DEVICE` if the serial path differs from `/dev/ttyACM0`.

### Build the flash edition from source

Run `pio run -d firmware -e mathflash`. The default `teensy41` build keeps the original show and SD support. The recording list lives in `priv/static/math/shoot.json`. Check a selection with `python3 firmware/scripts/flash_pack.py v4` or use `python3 firmware/scripts/flash_pack.py custom lasagna tori --output selected.hex` after the first build.

The packer reserves 7,920,000 bytes of the firmware for independently decodable GIF frames and their indexes. The v4 selection uses 7,860,988 bytes. The packer changes only that section, preserving board code and entry points. USB method 54 returns a 128-bit little-endian film bitmap after bytes FE 02. Standard firmware rejects the optional query with FE 01. Shot IDs 113–127 belong to the flash edition. The built-in shot list and the card export for the standard edition stay unchanged.

```sh
python3 firmware/integration/flash.py
python3 firmware/integration/films.py --flash
```

## Standard edition and SD recording

There are 48 timeline cues, 20 still portraits and six gags. Each cutaway fits the 128 × 96 panel. The timestamp, cue line and qualifications stay in the booth. The 2026 running order supplied for the episode is the editorial source. The drawings include visual analogies, and the portraits are original generated illustrations.

## Audition the 26 new loops

Open [the cutaway gallery](http://chyron.local:4000/mathpocalypse?cuts) for 26 loops at 25 fps. Each lasts 6.4 seconds. **Play all** runs through the reel from the selected shot. Press **Space** to pause, the arrow keys to step by one frame, **[** or **]** to change shots and **F** for fullscreen. Click a time in the shot list to freeze there. The hosted review copy also has **B** to compare the previous artwork at the same point in its loop.

Start with **Jacobian collision**. Compare zero with **3.20 s**. The output makes one full turn while the two outer inputs swap places. For the three Riemann shots, count the lights on the iris, watch the gates narrow the strip, then follow the ribbons through zero. For **The last inference**, let the surface fall away until only the slice at Y = 0 remains.

**Math & sources** opens the calculation and the references for the chosen frame sequence. The same notes are available for [arithmetic](priv/static/math/notes/arithmetic.md), [geometry](priv/static/math/notes/geometry.md), [algebra](priv/static/math/notes/algebra.md) and [analysis](priv/static/math/notes/analysis_films.md). **Open scene designer** loads that shot in local rehearsal, leaving the panel alone. To send a take, open the regular booth below.

## Pick a setup

**Shoot with the current Teensy firmware.** With the panel powered down, copy the pack’s `gifs/math` directory into the existing `gifs` directory on its microSD card. Keep the other folders. Check for `/gifs/math/knot.gif` on the card. Reinsert it and run the updated Pi controller. Open [the Mathpocalypse booth](http://chyron.local:4000/mathpocalypse), sign in as `beef` with your booth password and select **SD card** above the scenes. Each scene uses one finished file. Select a scene, wait for the preload and click **Send to panel**. The old text layers, brightness, melt, hue and screen cues work over these GIFs.

**Shoot without updating either device.** Put a few finished GIFs in an existing folder such as `/gifs/transparent/`. Open the original `/operator`, select the GIF scene, choose that folder, type the full path such as `/gifs/transparent/rhombus.gif`, then take the draft. Use a fresh filename if a file would be overwritten. The original booth only offers its existing folders.

**Upgrade a previous card.** The 26-shot pack replaces just those 26 files in `/gifs/math/`. Back up any custom GIFs with the same names first. Either pack includes those same files. Use the full pack for a fresh card. Recalled drafts keep their previous stack and effects. To try a new preset from scratch, save a copy of any edits you like and use the curved arrow.

**Remix on the hardware.** With the updated controller and matching Teensy 4.1 firmware, choose **Layered**. Keep those 26 GIFs on the card for 25 fps. The remaining layers play from flash. Open **Add layer** to combine diagrams, still portraits, backgrounds, all six scrolls and original show widgets. For a talking-head gag, add Dr. Beef Supreme in front of Proof rain. Drag a layer or use the arrows. The highest layer is in front. SD and the telethon intro cover everything below them. A stack takes up to 23 distinct layers. Two or three bold ones usually read best on camera.

**Rehearse away from the panel.** Open `/mathpocalypse?rehearse` or the standalone browser preview. This uses local browser storage and never posts to the controller. Rehearsal has no live trading data or custom SD footage. For a clean 4∶3 recording open **Output** and double-click the picture to fill the screen. Keep the preview and output in the same browser. The LED grid is confined to the preview.

## Between takes

- Press **/** to search. Try **728**, **Kakeya**, **Riemann** or **forklift**. Use the left and right arrows to preview adjacent results. **Alt+Enter** sends a prepared scene. Press **R** after sending to start the displayed film again. This restarts the film clock, leaving brightness, scrolls and effect fades alone.
- When another show is staged, the first page view leaves it in place. **Load draft** or selecting a scene starts working in the shared booth draft. Only the explicit send changes the main picture. The original booth shares this state. When USB is offline, sending updates the browser stage and the controller’s saved display, which loads when the panel reconnects.
- Use the disk icon to save a named copy before making changes. The bookmark tab recalls saved copies. Edits persist on each preset. The curved arrow restores the original math stack and clears its effects while keeping brightness. Layered and SD editions keep independent settings.
- **Draft** previews target values immediately. **Live**, one-shots and photo splice affect the current output directly. Melt and hue on the panel retain the original 15-second fade. Crack and Shooting stars last ten seconds. Existing photo splices use the telethon images and can be switched off under Photo splice.
- **GIF** renders the draft into a new full-frame 128 × 96 loop, including its current melt and hue. Choose one loop or a fixed duration. A mix of unrelated periods can jump at the seam. Brightness stays adjustable on the panel. With more than 256 colours in a frame the exporter reduces that frame’s palette. Copy the download to `/gifs/math/`, choose **SD card**, use the pencil beside the SD layer and enter the filename. Clear the scene’s FX to avoid applying them twice. Arbitrary card files are visible on the physical panel only.

## Four cuts to try first

1. **04:15 · The fifth distance.** Count the four sides out loud, then wait for the short diagonal to turn yellow. The exact model fixes all four side lengths and holds the final angle at 60 degrees. The panel rounds to pixels. This example illustrates the question independently of the asymptotic result.
2. **05:35 · Cycle double cover.** Each face of a tetrahedron contributes a triangle. Count one mark for the first visit and a double line for the second. Every edge belongs to two faces.
3. **12:42 · Skein lasagna.** Follow the gold ring through the split and the reunion. Let the `2X` land before cutting to the two tori.
4. **14:48 · The forklift.** Give it one complete lift. Cut to the barbell and leave the original question hanging.

## The two topology shots

**Skein lasagna** runs for 6.4 seconds at 25 fps. The gold trace is a cross-section of a genus-one surface with two boundary circles. At **1.96 s** the circle splits and at **4.04 s** the two circles merge. Freeze on either saddle for a figure eight. The sparks trace the surface. They carry no anyon data or Khovanov dot decorations.

The glass balls stand for the input and the result of a local evaluation. A [lasagna filling](https://arxiv.org/pdf/2206.04616#page=4) has a surface in a four-manifold with interior balls removed. Each input ball carries a state for the link on its boundary. A local filling can be replaced by its evaluated state. The shot shows a simple case with an unknot at each end. In the [ordinary Khovanov theory](https://homepages.math.uic.edu/~kauffman/IntroKhovanov.pdf#page=10) over the rationals, use `A = ℚ[X]/(X²)`. Splitting gives `Δ(1) = 1 ⊗ X + X ⊗ 1`. Merging multiplies the factors, so `mΔ(1) = X + X = 2X`.

**Parallel tori** shows the first pair in the [December preprint’s construction](https://github.com/openai/math/blob/main/preprints/Exotic-four-spheres-detected-by-Khovanov-homology-December-4-2026/README.md) schematically. The sparks turn the same way around the tubes while the arrows reverse the longitude. Reversing one of these two directions reverses the surface orientation. The paper’s global result depends on how the tori sit in four dimensions. The local handle calculation only illustrates the rules. The [formal proof of existence](https://github.com/openai/math/blob/main/lean/docs/381.md) takes a separate route.

## Controller and firmware

Use the Pi’s existing environment and [run instructions](README.md). For a separate recording session set `SHOW_FILE` to a fresh writable path. Build a release on the Pi itself with Elixir 1.18+ and OTP 27+.

```sh
MIX_ENV=prod mix deps.get --only prod
MIX_ENV=prod mix release
```

Stop the old controller before starting the new one with the existing password and serial device settings. Only one instance can own the USB port. For the optional layered firmware, stop the controller and use the supplied Teensy 4.1 HEX with Teensy Loader or build with `pio run -d firmware`. See [the hardware instructions](README.md#verification). The build targets the existing SmartLED Shield V5 and C-shaped stack.

The card version uses method 39 to select an exact file. The layered build adds film IDs 32–112 to field 44 and method 53 for film restart. IDs 23–31 stay unused. The firmware decodes GIFs on the Teensy and reuses the original film cache budget. Neither path streams frames over USB. Stock firmware will reject new film IDs. If that happens switch to **SD card** and select a prepared file.

The layered build indexes the 26 high-rate GIFs at compile time. It reads one compressed frame at a time into a shared 20 KiB buffer. When the card is absent or a frame fails its checksum, the layer uses a flash backup sampled every 400 ms at the same point in the loop. If a new shot seems to play at 2.5 fps, check the file path and version. Keep custom exports under fresh filenames and use **SD card** to play them. To change the art for a built-in layer, regenerate the GIF, copy it to the card and rebuild the corresponding firmware together.

## Regenerate and test

The shared catalog is `priv/static/math/catalog.json`. Keep film IDs stable when editing it. The still portraits are checked-in transparent GIF masters. The other artwork is drawn in code. Use Python with Pillow and NumPy for generation, plus Playwright with Chromium for the browser rehearsal. Set `CHROMIUM` for a non-default executable.

```sh
python3 art/mathpocalypse.py
python3 art/math_card.py /tmp/qyron-card
mix test
pio run -d firmware
python3 firmware/integration/usb.py
python3 firmware/integration/films.py
python3 firmware/integration/cues.py
python3 test/e2e/mathpocalypse.py
```

The browser exporter uses gifenc 1.0.3 under the MIT license. Space Grotesk and JetBrains Mono are bundled with their OFL licenses.
