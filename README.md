# Qiron

The Too Late Show audience calls the price of Dr. Crow’s unborn child’s blood. Give the audience the root URL. Open `/stage` for an optional browser monitor or projector feed. The physical QYRON runs directly from the Pi with the stage tab closed. Doctor Beef Supreme runs the show from `/operator`.

## Voice prompter and Chiron cues

Run `./start-chiron` on the x86-64 Linux laptop beside the camera. The [Chiron Reader guide](reader/README.md) covers automatic and spoken cues, offline rehearsal, the optional Vocal Teleprompter desktop connection and arming the Pi for takes.

## Mathpocalypse cutaways

For a shoot without a Teensy SD card, use the [flash kit and swap instructions](MATHPOCALYPSE.md#record-without-an-sd-card). The dedicated `mathflash` firmware carries the v4 shots and Dr. Beef. The default firmware keeps the Too Late Show library.

Open [the cutaway gallery](http://chyron.local:4000/mathpocalypse?cuts) to audition 26 animated examples and inspect the math frame by frame. [The Mathpocalypse booth](http://chyron.local:4000/mathpocalypse) has all 74 shots in the 128 × 96 scene designer. The [shoot guide](MATHPOCALYPSE.md) covers playback on the existing firmware, editable layers, GIF export and repeat takes. Use `/mathpocalypse?rehearse` to work locally in the browser.

## Run a rehearsal

Install Elixir 1.18 or later on Erlang/OTP 27 or later. From this checkout, run the following in zsh.

```sh
mix deps.get
read -rs 'OPERATOR_PASSWORD?Booth password (3 or more characters): '
export OPERATOR_PASSWORD
mix run --no-halt
```

The password prompt above uses zsh. In Bash use `read -rs -p 'Booth password: ' OPERATOR_PASSWORD`. Open `http://localhost:4000` on the server. On a phone connected to the same Wi-Fi, use the server’s LAN address and port 4000. Sign into the booth with username `beef` and the password you set.

1. Open `/operator` and `/stage` in separate windows. In the booth, select **Introduction**. The stage keeps its current picture while the booth prepares the telethon loop.
2. Press the red **Take live** button or **Alt+Enter** anywhere in the booth, including a text field. The button and shortcut are active once a changed draft is ready. With USB disconnected you can take the draft to the browser stage for a laptop rehearsal.
3. Prepare **GIF**, choose a folder or enter a full SD path such as `/gifs/joker/hotline.gif`, and type the five scrolls. You can also set their speeds, brightness and an optional feature line or effect. Take the cue when you want those changes on air. The browser stage shows the overlay text and identifies the SD selection. The Teensy plays the SD file.
4. Prepare and take **Blood Futures**. Hold the drift and set the mark to 100. Open two audience seats in separate browser profiles and call opposite directions at 1×. Set the mark to 110. The stage shows the price, candles, 55,000 PISS COIN of long exposure and 55,000 of short exposure. The seats show 55,000 and 45,000 PISS COIN.

The booth’s left sidebar lists seventeen built-in saved scenes, followed by your own saved scenes in alphabetical order:

- **Introduction**: the telethon film.
- **Telethon Call-In**: the telethon film with a voicemail pledge crawl and the call-in banner.
- **Join the Game**: Dr. Beef Supreme under the join banner, with GET IN, LOSER / WE'RE TRADING BLOOD and the exchange ticker.
- **Blood Futures**: candlesticks, the Baby Blood price and open interest with the ticker.
- **Degen Mode**: candlesticks and the ticker under a long crawl of trading rants, with POSITIONS OR BAN across the top.
- **Liquidation Watch**: Blood Futures plus the top-three leaderboard and liquidation alerts.
- **GIF**: the SD card GIF with all six scrolls.
- **Joker: Why So Levered**, **Koyaanisqatsi Doom**, **Yes We Can Trade Blood**, **Praise Bob** and **Blood & Blood Accessories**: SD GIF folders joker, koyaanisqatsi, obama, subgenius and hank, each with matching text.
- **Dr. Crow** and **Dr. Beef Supreme**: the ten-second portraits.
- **Oracle of Omaha**, **Kept You Waiting** and **Palantir Prenatal Feed**: Warren Buffett, Solid Snake and Peter Thiel with their own crawls.

An existing show gains any built-in scene it lacks when the booth starts. Your saved scenes and your edits to existing built-ins stay as they were. Click a scene or use the up/down arrows with the list focused to load its draft into the preview. Changes to that scene are remembered. **Save as** creates a separate named copy. **Take live** or **Alt+Enter** puts the selected draft on air. Brightness is at the bottom of the booth.

The 24-second Introduction places Crow, Beef, Peter Thiel and Santa against the poster’s ochre jungle and falling petals. The CAW-IN and Santa Tracker sequences return to an ensemble Christmas Telethon title. The Teensy plays the intro and the cast portraits, Solid Snake, Daniel and Warren Buffett directly from flash. The browser stage uses the same GIFs. To regenerate the intro from its source art, run `python3 art/telethon.py` with Pillow installed before building the firmware.

The **Scroll phrase library** searches full phrases and their titles. Choose a scroll or press **Random phrase + spot** to place one in the draft. Take the scene to put it on air. Each scroll accepts 32,767 UTF-8 bytes. The Pi launcher reads a personal catalog from `~/.config/qiron/phrases.json`, falling back to the bundled starter cues. The file is a JSON array of objects with `title` and `text` strings.

## Game rules

Each seat starts with 50,000 PISS COIN. Each position uses the full seat balance at the chosen leverage (1× through 50×, default 1×). At 10×, a 1% move in your direction earns 10% of the entry balance. Each Long or Short button shows the liquidation price for that call. “Outside range” means the mark cannot reach the threshold under the show’s price limits. Move the leverage slider with a position open to resize it at the current mark. The seat keeps its accrued P&L. Subsequent moves use the new leverage and liquidation price. Switching sides settles the old position first. A balance of zero closes the position and starts a one-minute cooldown. The server automatically grants a new 50,000 PISS COIN slug when the cooldown ends. The phone charts equity minus the starting grant for each slug, with a gap between liquidation and the next grant. Choose a slug to inspect its history. A seat keeps its latest 24 slugs, with up to 192 samples per slug. The cooldown and balances survive server restarts. A seat saved by an older release in its five-minute cooldown gets its next slug one minute after its liquidation, or at its old deadline if that is sooner. When upgrading an old snapshot, the server settles open positions at the saved mark under the old rules and converts each old credit into 50 PISS COIN.

The mark starts at 100.00 and moves every two seconds within a range of 1.00 to 10,000.00. In the operator booth, Volatility sets the largest random move per tick, from ±0% to ±5%. The default is ±0.5%. The setting applies on the next unheld tick and survives a restart. The booth can hold the drift, move the mark by 5%, or set it directly. The audience sees the live Baby Blood price, position, balance and personal P&L in every on-air scene.

## Run on a show server

Run one application instance behind an HTTPS reverse proxy at the root of a show subdomain. Set `PORT`, `OPERATOR_PASSWORD`, `COOKIE_SECURE=true`, and `SHOW_FILE` to an absolute path on a persistent volume. Serve the app and its API on the same origin. The booth stays locked until you configure a password of at least 3 characters.

```sh
MIX_ENV=prod mix deps.get --only prod
MIX_ENV=prod mix release
_build/prod/rel/qiron/bin/qiron start
```

The market process serializes trades and operator commands. A separate writer process saves the market, seats, candles, on-air display, prepared draft and draft revision to a single snapshot, so a slow SD card never stalls trading or the booth. The writer saves each change as soon as it is idle. While a write is in progress it keeps only the newest state, so the snapshot can trail an acknowledged change by one write. Stopping the booth with one Ctrl+C or SIGTERM writes the final state before exit. Restarting restores that show. Point `SHOW_FILE` at a fresh path to rehearse a separate show. The default path is `data/show.etf`.

## Run the booth on the Raspberry Pi 4

Run the Elixir application on the Pi that has the Teensy plugged into USB. The same application serves the audience, booth and stage. For a show URL, point the HTTPS reverse proxy at that Pi. The server needs Linux, Python 3 and permission to open the USB serial device. Raspberry Pi OS usually grants serial access through the `dialout` group. Restart the login session after changing groups.

The controller opens `/dev/ttyACM0`. To select a stable device name, set `QYRON_DEVICE` to the Teensy symlink under `/dev/serial/by-id/` before starting the app. Run only one controller on the port. Stop the running controller before flashing over USB.

## Mix widgets and melt the screen

Choose a mode in the booth to recall its widget stack. The list runs from back to front. Use **Add to front**, the arrows, and **×** to build the stack. Each widget can appear once. The portraits have transparent backgrounds. Select **Solid Snake** as the GIF mode background to place text over his ten-second idle, or add him to any scene using the widget picker. **Daniel** works the same way: his gold middle-finger glasses glint, flex and flash a green candle chart while slime drips from his bucket hat. So does **Warren Buffett**: he sips a Cherry Coke, waggles his eyebrows while a candle chart and a BRK.A ticker flicker across his glasses, and throws the booth a slow wink. The chart draws only its grid and candles, leaving GIFs and other lower layers visible. The intro and SD footage fill the entire screen. In GIF mode, **GIF mode background** swaps the back layer while keeping your text and ticker in front. Select an active scroll under **Scrolling layers** to set its message and speed.

The Blood Futures scene starts with candlesticks, a top-left Baby Blood price, and a bottom strip showing long and short open interest above the rightward ticker. Open interest uses each open position’s leveraged size at the current mark. You can add the ticker to any mode. PISSCOIN, PRICECOIN, BONER, FARTCOIN, ROGUE and CROW each have a fixed color and a simulated price. Their quotes move independently of the audience market.

Move **Melt** and **Hue shift** while watching the draft monitor. **Take live** switches the prepared stack and its effects together. **Melt live** sends the two slider settings directly to the on-air stack, leaving a different draft prepared. When both sliders are zero, that button uses 75% melt and 65% hue. Melt and Hue each reach their target in 15 seconds. A new target starts from the current level. **Clear live FX** fades both back to zero. The draft monitor and browser stage render from the same scene data. Animation clocks run on each display. SD footage and hardware macros are visible on the physical panel.

Add **Telethon call-in** to scroll the venue’s call-in number on the bottom row. Put the number on one line in `~/.config/qiron/callin-number` before starting the Pi booth or set `QYRON_CALLIN_NUMBER`. The banner reads **LEAVE US A VOICEMAIL AT** followed by the number, for example `LEAVE US A VOICEMAIL AT (678)561-5768`. Without a configured number it reads **TELETHON CALL-IN**. It shares the ticker strip. Put the one you want visible last in the widget list.

Enable **Audience join banner** to scroll the trade address, Wi-Fi name, and password across the top. Take the prepared stack to display it. The bundled Pi launcher reads the Wi-Fi name from line one and the password from line two of `~/.config/qiron/join-wifi`. For other installations set `QYRON_JOIN_SSID` and `QYRON_JOIN_PASSWORD` in the server environment. Because some phones cannot resolve `chyron.local`, the banner shows the Pi’s own LAN address and port, for example `192.168.1.57:4000`. The booth reads the address whenever it builds a scene, preferring the interface that carries the default route and skipping loopback, Docker and link-local addresses, so a Wi-Fi change reaches the on-air banner within a second without a restart. Without a private IPv4 address it falls back to `chyron.local:4000`. Set `QYRON_JOIN_URL` to override the address. The trading terminal shows the same address above its top traders. The complete message, including labels, must fit 240 UTF-8 bytes. Leave Wi-Fi fields unset to show only the trading address.

### Trader names, leaderboard and liquidation alerts

**Advanced ▸** at the bottom of the audience page opens `/advanced`, the same trading seat dressed as the QYRON Ω omniterminal for a phone: the erythrocyte price torus behind a giant live price, tickers, telemetry panels, a boot flash, event banners and a red-alert mode when the position nears liquidation. It uses the same APIs, numbers and controls as the simple page: name and rename, long or short at the chosen leverage, resizing an open position, the position card, cash out, candles with entry, liquidation and death-zone lines, the liquidation cooldown, P&L history, the leaderboard and the liquidation and reset toasts. **◂ SIMPLE** goes back. The page caps drawing at 30 frames per second and 1.5× pixel density, thins the torus on phones with four or fewer cores, stops drawing panels that are scrolled off screen or in a background tab, falls back to a 2D torus without WebGL, and nearly stops animating when the phone asks for reduced motion.

The first visit to the audience page asks for a trader name before trading. Names are 1 to 16 characters, unique without regard to case, and reduced to printable ASCII so the LED fonts can draw them: accents are folded, and emoji and control characters are dropped. The Pi stores the name on the phone’s seat in the show file, so it survives restarts and refills. The phone also remembers it to prefill the prompt. **Rename** changes it later. Seats from older show files are asked for a name on their next visit.

When a position is liquidated the market records the trader, side, leverage and lost stake. Phones show a toast, the trading terminal slams in a banner with rotating copy (LIQUIDATED, GOT WRECKED, IS REKT, DONATED BLOOD, BLED OUT, SPLATTERED) and adds the event to its live trades and cognition stream. Simultaneous liquidations queue. Add **Liquidation alerts** to any Chyron scene to flash the same alert on the panel, and **Leaderboard (top 3)** to show the three richest named traders by current equity, including unrealized P&L, abbreviated as K, M, B, T or Q PISS COIN. The audience page and terminal list the top five. Both widgets update on air like the price and quote fields.

### Emergency trading reset

The red **Emergency: reset trading** section under **Live oracle mark** wipes the game without restarting the booth. Press and hold **Hold 2 s to reset trading** for two seconds with the mouse, a finger or the Space key. Letting go early cancels. Clicks, Enter and short taps do nothing. The reset closes every open position and puts every seat back to 50,000 PISS COIN. It clears P&L charts, slug cooldowns, the liquidation feed and therefore the leaderboard and open interest. Trader names and seats stay, so phones stay signed in. The mark, drift, volatility, scenes and Chyron settings also stay. Check **Also forget player names** to send every phone back to the name prompt as well. Phones show **Market reset by the house** within two seconds. The terminal, stage and Chyron drop queued liquidation alerts and do not replay old ones.

Before it resets, the booth saves the current show next to the show file as `show.etf.before-reset-YYYYMMDD-HHMMSS` and shows that name. On the Pi the folder is `~/.local/share/qiron`. To undo a reset:

1. Stop the booth with one Ctrl+C and wait for it to exit.
2. Copy the backup over the show file, for example `cp ~/.local/share/qiron/show.etf.before-reset-20261205-213000 ~/.local/share/qiron/show.etf`.
3. Run `./start-booth` again.

**Crack the screen** breaks the live picture into falling pieces for ten seconds. **Shooting stars** sends rainbow streaks and sparks across it for ten seconds. A new button press replaces the active one-shot. The underlying scene keeps playing. The **Archive frame splice** control inserts one photo for one compositor frame every five seconds in test mode or every minute in show mode. The first photo appears after one full interval. Select **Off** to stop it.

The images are Victor Hugo King’s Dallas motorcade photograph from November 22, 1963, and the National Park Service view of the September 11 skyline with the Statue of Liberty in the foreground. The latter is credited to NPS employee Gene Kuziw in figure 16 of the Liberty Island inventory (printed page 61). Both were resized for the panel. [Library of Congress collection record](https://www.loc.gov/item/2004676894/) · [King rights statement](https://www.loc.gov/rr/print/res/489_king.html) · [National Park Service inventory](https://irma.nps.gov/DataStore/FileSource/Get/2188771)

The Pi stores layouts, prices and cues. The Teensy decodes local media, composites the layers into 128 × 96 RGB pixels, then applies displacement and color rotation before the frame swap. A six-price update occupies 28 bytes on USB including framing. A live FX update occupies six bytes. Running animations need no per-frame USB traffic.

## Run the trading terminal

Open the **Trading terminal** tab at the top of the booth, or go to `/terminal` and sign in as `beef`. The terminal is a full-screen trading desk for the audience to see over the operator's shoulder. It reads the mark, drift hold, volatility, long and short open interest, position counts, ten-second candles, exchange quotes and the on-air scene from `/api/stage`. Everything else on screen is invented. Press F for full screen. **◂ BOOTH** returns to the booth.

The dock at the bottom of the torus moves the market. **▼ DUMP** and **▲ PUMP** move the mark 5%, **HOLD** freezes the drift, and **−** and **+** change the volatility by 0.25% per two seconds. The same controls work from the keyboard.

| Key | Action |
| --- | --- |
| ↑ / ↓ | Pump or dump the mark 5% |
| Space | Hold or resume drift |
| [ / ] | Lower or raise volatility 0.25% |
| / or Enter | Open the command line |
| 1 – 5 | Moon, crash, margin call, singularity, kick |
| 0 or Esc | Clear the event |
| B | Replay the boot sequence |
| ? | Show the key card |

The command line accepts `mark 120`, `vol 1.5`, `up`, `down`, `hold` and `go`. The numbered events change only the terminal, not the price or the Chyron. Pair an event with ↑ or ↓ to move the market too. The **QYRON PHYSICAL MATRIX** panel renders the on-air scene with the same compositor as the stage. Scenes and text stay in the booth tab. The footer reads `QYRON LIVE` when the terminal reaches the server. Without the server it reads `SIMULATION` and drives a local market. The nebula and splash shaders come from [glsl-studies](https://github.com/gokayfem/glsl-studies) under the MIT License.

## How the booth stages a cue

The Pi owns the show state. `Qiron.Display` holds the mode, brightness and GIF settings, including the five scrolling layers and feature layer F. Each layer accepts up to 32,767 UTF-8 bytes. `Qiron.Market` keeps two display records in the show snapshot, one on air and one for the next take. It also aggregates the last four minutes of ten-second OHLC bars. Trading and the operator’s mark controls stay live in every display mode.

Editing the booth increments the draft revision. `Qiron.Panel` sends the settings to a staging buffer on the Teensy while the current mode continues running. A newer revision supersedes the previous preload. For a specific SD filename, the Teensy opens the file and decodes its first frame before reporting ready. A bad file path leaves the live cue running and the booth shows the error. Selecting an empty or missing folder allows a text-only scene.

**Take live** or **Alt+Enter** activates the prepared revision. The Teensy applies the staged mode, text, speeds, brightness and queued effect together, and the Pi publishes the new on-air scene after the Teensy acknowledges. In Blood Futures mode the Pi sends price, long/short open interest, candles and ticker quotes as they change. The Teensy draws the candle bodies and wicks directly into the 128 × 96 background layer.

A disconnected booth can take a scene to the browser stage. When USB returns, the controller restores the saved on-air settings, then prepares any different draft. One-shot effects run only on a connected take and are never replayed during recovery. If the connection drops in the middle of a take, check the booth’s on-air status after it reconnects.

## Build the Teensy 4.1 firmware

Use PlatformIO Core and Git on a build host. From the repo root run:

```sh
pio run -d firmware
```

The image is `firmware/.pio/build/teensy41/firmware.hex`. On a machine with the Teensy attached, use `pio run -d firmware -t upload` with the Teensy loader tools installed. Press the board’s program button if the loader asks. The target preserves USB Serial + HID, SmartLED Shield V5, the 128 × 96 HUB75 layout and C-shaped stacking. The firmware build pins SmartMatrix and applies the long-text changes automatically.

Keep the show’s GIFs on the Teensy microSD card. Use one directory per preset under `/gifs/`: `koyaanisqatsi`, `obama`, `flag`, `drugs`, `joker`, `spooky`, `subgenius`, `transparent`, `aj`, `blue`, and `hank`. Boot defaults to the Joker directory. Rehearse panel orientation, scroll speed, GIF colors and brightness on the actual rig.

## USB interface

The Pi and Teensy use one framed binary protocol over USB serial. Flash the new image before starting the new controller. Each framed request begins with `FE` (hex), a one-byte method index, and a little-endian unsigned 16-bit payload length. The Pi waits for `FE 00` (accepted) or `FE 01` (invalid) before sending the next request.

| Method index | Operation | Payload |
| --- | --- | --- |
| 0–5 | Start text on 1, 2, 3, 4, 5, F | Signed 32-bit little-endian repeat count, then text bytes without a NUL. The booth uses −1 for continuous scrolling. |
| 6–11 | Set scroll speed on the corresponding layer | One byte |
| 12 | Set brightness | One byte |
| 13–36 | Demo, shapes, pixels, backgrounds, blink, GIF controls and presets, clear loops | Empty |
| 37 | Activate mode directly | One byte: 0 = GIF, 1 = Blood Futures, 2 = Introduction, 3 = Dr. Crow, 4 = Dr. Beef Supreme |
| 38 | Update Blood Futures | Little-endian uint32 mark in cents, bulls, bears, then 1–24 OHLC tuples in cents, oldest first |
| 39 | Loop a specific SD GIF | Full path under the selected `/gifs/` folder, up to 240 bytes |
| 40 | Begin a new staged scene | Mode byte |
| 41 | Preload a field | One-byte field method followed by its normal payload |
| 42 | Take the prepared scene | Empty |
| 43 | Update ticker prices | Six little-endian uint32 prices in cents, in the ticker order above |
| 44 | Set widget stack | Melt and hue bytes (0–100), followed by 0–23 distinct widget IDs in back-to-front order |
| 45 | Set live effects | Melt and hue bytes (0–100) |
| 46 | Play a one-shot on the live screen | Type byte (1 = crack, 2 = stars) followed by a little-endian uint32 seed |
| 47 | Set live photo splice interval | One byte, 0, 5 or 60 seconds |
| 48 | Set join banner text | 1–240 UTF-8 bytes |
| 49 | Price and open interest | Little-endian uint32 mark in cents, then uint64 long and short notional in cents |
| 50 | Set call-in banner text | 1–120 printable ASCII bytes |
| 51 | Leaderboard | Count byte (0–3), then per trader a little-endian uint64 balance in cents, a name length byte (1–16) and that many printable ASCII bytes |
| 52 | Liquidation alerts | Count byte (0–4), then per event, oldest first, a little-endian uint32 sequence, side byte (1 = long, 2 = short), leverage byte (1–50), uint64 stake lost in cents, a name length byte (1–16) and printable ASCII name |
| 53 | Restart the displayed films at frame one | Empty |

IDs 32–112 in field 44 are the Mathpocalypse films in [the catalog](priv/static/math/catalog.json). IDs 23–31 are reserved. Exact paths in `/gifs/math/` use method 39 without a folder selection command.

Widget IDs 0–7 are SD, chart, intro, Crow, Beef, Peter, Santa and ticker. IDs 8–13 select scrolls 1–5 and F. IDs 15 and 16 enable the price and open-interest widgets and use field 49. Open interest also uses ticker field 43. ID 18 selects Solid Snake, ID 19 selects Daniel and ID 22 selects Warren Buffett. ID 20 draws the top-three leaderboard in the top-right corner and requires field 51. ID 21 flashes a liquidation banner across the middle for four seconds per event and requires field 52. The Teensy queues up to four alerts it has not seen in the previous list, so resending the same list never replays an alert. ID 17 displays the venue’s call-in number and requires field 50. ID 14 enables the join banner and requires field 48 in its prepared scene. Preload the stack as the first field of a custom scene, then send its required data and take. Live quote and FX updates can run while another scene is staged.

`GET /api/stage` exposes the on-air display, current mark, long/short notional, open counts and candles. The authenticated `GET /api/panel` exposes the draft, its revision, the on-air mode and preload status. A booth edit posts to `/api/operator`; a take posts `{"take": revision}` to that endpoint. A stale revision returns HTTP 409.

## Verification

Run `mix test` for the market, snapshot and display integration checks. On Linux, the browser rehearsal starts its own server with a temporary snapshot and booth password, opens independent audience seats and attaches a simulated Teensy over a pseudo-terminal. Install the test-only browser dependency in a virtual environment:

```sh
python3 -m venv /tmp/qiron-browser
/tmp/qiron-browser/bin/pip install playwright
/tmp/qiron-browser/bin/python -m playwright install chromium
/tmp/qiron-browser/bin/python test/e2e/show.py
```

Set `CHROMIUM` to use an already-installed Chrome or Chromium executable. The test operates the booth, verifies two opposite positions against the same mark, and checks that a full-size cue stays off air until Alt+Enter. It also checks missing-file rejection, offline takes and USB reconnect.

Run the firmware parser integration check on Linux with Python 3 and a C++17 compiler. It sends fragmented and maximum-size cues over a pseudo-terminal, checks accepted and rejected replies, and verifies that unframed input has no effect.

```sh
python3 firmware/integration/usb.py
```

After building the firmware, run `python3 firmware/integration/films.py` with Pillow installed. This exercises the firmware GIF decoder and compares its 128 × 96 output against the source animations through each loop boundary.

## First physical test

Start the rehearsal in a fresh checkout on the Pi connected to the Teensy. Quit the old controller and stop its service if it normally launches automatically. Leave the show microSD card in the Teensy. Download the matching Teensy 4.1 HEX and flash it from the Pi with PJRC’s command-line loader. Tap the board’s Program button once when the loader is waiting.

```sh
teensy_loader_cli --mcu=TEENSY41 -w -v ~/qyron-teensy41.hex
ls -l /dev/serial/by-id/
python3 firmware/integration/panel.py /dev/ttyACM0
```

Substitute the Teensy’s actual device path in the last command. Run this check with the booth stopped. It uses only Python 3, sets brightness to 64 out of 255, sets the middle row speed to zero and displays **QYRON PI TEST**. Five acknowledgments cover the prepared cue and take. Seeing those words on the board also tests the display output. Starting the booth restores its saved settings.

For the physical rehearsal, follow the four booth steps above with **USB connected**. Watch the LEDs while typing a cue. They should keep the current scene until you see **Draft preloaded on panel** and press **Alt+Enter** or **Take live**. Check the exact GIF and all five scroll orientations, the long/short open interest and candle movement, and a full 24-second Introduction cycle.
