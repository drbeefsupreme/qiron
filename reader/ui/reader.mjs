import { icon } from "./icons.mjs";
import { sample, parse, Cursor, Interpreter } from "./script.mjs";
import { Microphone, local, request } from "./audio.mjs";

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const clock = (seconds) => pad(Math.floor(seconds / 60)) + ":" + pad(Math.floor(seconds % 60));
const button = (id, label, symbol) => $(id).replaceChildren(icon(symbol), el("span", "", label));
const pressed = (id, value) => $(id).setAttribute("aria-pressed", String(value));
const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
function el(tag, className = "", text = "") {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
}
function restore(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("chiron." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key, value) {
  try {
    localStorage.setItem("chiron." + key, JSON.stringify(value));
  } catch {
    note("Storage unavailable. Export your script to keep it.", true);
  }
}
let noticeTimer;
function note(message, error = false) {
  clearTimeout(noticeTimer);
  $("notice").hidden = false;
  $("notice").dataset.error = error;
  $("notice").textContent = message;
  noticeTimer = setTimeout(() => ($("notice").hidden = true), error ? 7300 : 2300);
}

const options = {
  size: 0,
  eye: 27,
  pace: 145,
  mode: "auto",
  device: "",
  engine: "builtin",
  ...restore("settings", {}),
};
if (!document.documentElement.hasAttribute("data-vocal")) {
  options.engine = "builtin";
  $("engine").lastElementChild.disabled = true;
}
const catalog = await fetch("math/catalog.json").then((r) => r.json());
const scenes = new Map();
for (const item of catalog) {
  if (item.group === "Overlays") continue;
  const preview = item.group === "Portraits" ? "math/" + item.key + ".gif" : "math/posters/" + item.key + ".png";
  scenes.set(item.key, { ...item, preview, widgets: (item.layers || [item.key]).map((k) => "math-" + k) });
}
scenes.set("beef", { name: "Dr. Beef Supreme", preview: "dr-beef.gif", widgets: ["beef"] });
const compositor = window.QyronCanvas($("preview"), { instantFx: true });
let current, script, cursor, mic, interpreter;
let shown = null,
  held = false,
  restart = 0,
  hue = 0,
  melt = 0,
  words = [],
  rows = [],
  markers = [];
let panel = null,
  transmitting = false,
  pending = null,
  polling = false;
let playing = false,
  starting = false,
  running = false,
  demo = false,
  demoTimer,
  tick = 0,
  elapsed = 0;
let desktopTimer,
  seeking = false,
  desktopReady = false;
const auto = () => options.mode === "auto";
const native = () => options.engine === "desktop";
const armed = () => !!panel?.armed;
const titleOf = (key) => scenes.get(key)?.name || (key ? "Saved Pi scene" : "Keep screen");
const card = () => script.cards[cursor.frontier];
const currentKey = () => (held ? shown : card().scene);

function draw(key, fx = {}, again = false) {
  shown = key;
  const item = scenes.get(key);
  const widgets = (fx.widgets || item?.widgets || []).filter(
    (id) => id.startsWith("math-") || id === "beef" || /^line[1-5F]$/.test(id),
  );
  melt = fx.melt || 0;
  hue = fx.hue || 0;
  compositor.update({
    widgets,
    layers: fx.layers,
    brightness: fx.brightness ?? 255,
    melt,
    hue,
    restart_at: again ? ++restart : null,
    restart_elapsed_ms: 0,
  });
  $("noImage").hidden = !!widgets.length;
  $("noImage").textContent = item ? "Preview unavailable" : "No scene";
  $("sceneTitle").textContent = titleOf(key);
  $("sceneTitle").title =
    !armed() && item?.id?.toString().startsWith("stack-") ? "Saved scene · GIF layers only" : titleOf(key);
  $("again").disabled = !key;
  status();
}
function status() {
  document.body.dataset.live = armed();
  $("status").textContent = !local
    ? "Browser rehearsal"
    : armed()
      ? "On panel"
      : panel
        ? "Standby"
        : "Rehearsal";
  $("connect").lastElementChild.textContent = armed() ? "Disarm" : panel ? "Pi output" : "Connect Pi";
  $("monitorLabel").textContent = armed() ? "Chiron · live" : "Chiron preview";
  $("focusStatus").textContent =
    (armed() ? "LIVE" : "PREVIEW") +
    "  ·  " +
    (held ? "HOLD" : pad(cursor.frontier + 1)) +
    "  ·  " +
    (running ? "MIC ON" : demo ? "DEMO" : "MIC OFF") +
    "  ·  F to exit";
  $("demo").disabled = armed() || !!mic || starting;
  $("edit").disabled = starting || armed();
  $("arm").disabled = transmitting || !panel?.ready || !!panel?.dirty || demo || !!missing().length;
}
function row(key, label, number) {
  const item = scenes.get(key);
  const b = el("button", "row");
  if (number) b.append(el("span", "index", pad(number)));
  if (item?.preview) {
    const img = el("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = item.preview;
    b.append(img);
  } else {
    const block = el("span", "thumb");
    block.append(icon(key ? "display" : "pause"));
    b.append(block);
  }
  b.append(el("span", "caption", label));
  b.title = label;
  return b;
}

function renderScript() {
  words = [];
  rows = [];
  markers = [];
  $("script").replaceChildren();
  $("queue").replaceChildren();
  for (const [i, c] of script.cards.entries()) {
    const section = el("section", "card");
    const tag = el("div", "mark");
    const name = titleOf(c.key);
    if (!auto() && i > 0) tag.append(el("em", "", "“Chiron, next slide”"));
    tag.append(el("strong", "", pad(i + 1)), el("span", "", name));
    section.append(tag);
    markers.push(tag);
    let previous = null;
    for (const segment of c.segments) {
      if (segment.word === -1) {
        if (previous && !/^\s/.test(segment.text)) previous.append(segment.text);
        else {
          section.append(segment.text);
          previous = null;
        }
      } else {
        previous = el("span", "word", segment.text);
        previous.dataset.index = segment.word;
        words.push(previous);
        section.append(previous);
      }
    }
    $("script").append(section);
    const b = row(c.key, name, i + 1);
    b.addEventListener("click", () => jump(i));
    $("queue").append(b);
    rows.push(b);
  }
  document.title = current.title + " · Chiron";
  $("title").textContent = current.title;
  $("length").textContent = "/ " + clock((script.words.length * 60) / options.pace);
  $("length").title = "Estimated duration at " + options.pace + " wpm";
  for (let i = 0; i < cursor.index; i++) words[i].classList.add("done");
  stylePaper();
  updatePosition(-1, true);
  inventory();
}
function stylePaper() {
  $("script").style.fontSize = options.size ? Math.min(options.size, innerWidth * 0.102) + "px" : "";
  const height = $("paper").clientHeight;
  $("script").style.paddingTop = height + "px";
  $("pointer").style.top = options.eye + "%";
  align(false);
}
function waiting() {
  return !auto() && !demo && cursor.frontier < cursor.card;
}
let scrolling,
  inspecting = false;
function align(smooth = true) {
  if (inspecting || !words.length) return;
  const paper = $("paper");
  const anchor = waiting()
    ? markers[cursor.card].querySelector("em")
    : words[Math.min(cursor.index, words.length - 1)];
  const bounds = anchor.getBoundingClientRect();
  const top =
    paper.scrollTop +
    bounds.top +
    bounds.height / 2 -
    paper.getBoundingClientRect().top -
    (paper.clientHeight * options.eye) / 100;
  if (Math.abs(paper.scrollTop - top) < 1) return;
  paper.scrollTo({ top, behavior: smooth && !prefersStill ? "smooth" : "instant" });
}
function inspect(flag) {
  inspecting = flag;
  $("return").hidden = !flag;
  clearTimeout(scrolling);
  if (flag) scrolling = setTimeout(() => inspect(false), 4200);
  else align();
}
$("return").onclick = () => inspect(false);
$("paper").addEventListener("wheel", () => inspect(true), { passive: true });
$("paper").addEventListener("touchmove", () => inspect(true), { passive: true });
$("script").onclick = (e) => {
  const i = e.target.dataset.index;
  if (i != null) jump(null, Number(i));
};
new ResizeObserver(stylePaper).observe($("paper"));
document.fonts.ready.then(stylePaper);

function updatePosition(old, force = false) {
  const n = cursor.index,
    active = cursor.frontier;
  if (old >= 0) {
    words[old]?.classList.remove("current");
    for (let i = Math.min(n, old); i < Math.max(n, old); i++) words[i].classList.toggle("done", i < n);
  }
  $("script").querySelector(".waiting")?.classList.remove("waiting");
  if (waiting()) markers[cursor.card].classList.add("waiting");
  else words[n]?.classList.add("current");
  $("progress").style.width = (n * 100) / words.length + "%";
  $("progress").parentNode.title = n + " / " + words.length + " words";
  $("pointer").hidden = cursor.end;
  if (force || !rows[active].matches('[aria-current="true"]')) {
    rows.forEach((b, i) => {
      b.setAttribute("aria-current", String(i === active));
      markers[i].classList.toggle("active", i === active);
      b.querySelector("i.indicator")?.remove();
      if (i === active) {
        const glyph = icon("sync");
        glyph.classList.add("indicator");
        b.append(glyph);
      }
    });
    const list = $("queue"),
      b = rows[active];
    const y = b.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (y < 0 || y + b.offsetHeight > list.clientHeight) list.scrollTop += y - list.clientHeight * 0.36;
    $("count").textContent = pad(active + 1) + " / " + pad(rows.length);
    $("prev").disabled = active === 0;
    $("next").disabled = active === rows.length - 1;
    status();
  }
  align(!force);
}
function follow(index) {
  const old = cursor.index;
  const key = cursor.advance(index, auto() || demo);
  if (key && !held && key !== shown) send(key);
  if (old !== cursor.index) updatePosition(old);
  if (cursor.end && demo) stop();
}
async function jump(number, word, replay = false) {
  if (starting || seeking) return;
  if (number != null && !script.cards[number]) return note("No more cues in that direction.");
  const old = cursor.index;
  cursor.pickup(word ?? script.cards[number].firstWord);
  if (running && native()) {
    seeking = true;
    cursor.pickup(card().firstWord);
    try {
      await request("mic/seek", { slide: cursor.frontier + 1 });
    } catch (error) {
      cursor.pickup(old);
      fail(error);
      return;
    } finally {
      seeking = false;
    }
  }
  if (interpreter) interpreter = new Interpreter();
  inspecting = false;
  $("return").hidden = true;
  updatePosition(old, true);
  if (!held && card().scene) send(card().scene, replay && shown === card().scene ? "again" : "show");
}
function hold(value) {
  held = value;
  button("hold", held ? "Follow" : "Hold", held ? "sync" : "pause");
  pressed("hold", held);
  if (!held && card().scene) send(card().scene);
  status();
}
function command(action) {
  note("Chiron · " + action);
  switch (action) {
    case "next slide":
      return jump(cursor.frontier + 1);
    case "go back":
    case "previous slide":
      return jump(cursor.frontier - 1);
    case "again":
      return send(shown, "again");
    case "freeze":
    case "hold screen":
    case "hold":
      return hold(true);
    case "repeat cue":
      return jump(cursor.frontier, null, true);
    case "follow":
      return hold(false);
    case "blackout":
      hold(true);
      return send("black");
    case "melt":
    case "reset":
      return send(shown, action);
  }
}

// The Pi stays read-only until Arm. Never queue a missed take across a disconnect.
const missing = () =>
  panel ? [...new Set(script.cards.map((c) => c.key).filter((k) => k && !panel.available.includes(k)))] : [];
function inventory() {
  const absent = missing();
  rows.forEach((b, i) => {
    const unavailable = absent.includes(script.cards[i].key);
    b.classList.toggle("missing", unavailable);
    b.title = unavailable ? "Unavailable on this panel" : titleOf(script.cards[i].key);
  });
  $("connected").hidden = !panel;
  $("login").hidden = !!panel;
  if (panel) {
    $("info").textContent = panel.dirty
      ? "The booth has a draft. Take or discard it before arming."
      : !panel.ready
        ? "Waiting for the panel…"
        : "Panel ready · " + panel.available.length + " scenes available";
    $("availability").textContent = absent.length
      ? "Unavailable on this panel — " + absent.map(titleOf).join(", ")
      : demo
        ? "Stop the demo before arming."
        : "Every cue is available.";
  }
}
function updatePanel(state) {
  const wasArmed = armed();
  const refresh = panel?.saved.length !== state?.saved.length;
  panel = state;
  if (panel) for (const item of panel.saved) scenes.set(item.id, item);
  if (refresh && script.cards.some((c) => c.key?.startsWith("stack-"))) renderScript();
  if (armed() && (!wasArmed || shown !== state.live || melt !== state.melt || hue !== state.hue))
    draw(state.live, state);
  inventory();
  status();
}
function outputError(error) {
  pending = null;
  if (panel) panel.armed = false;
  $("piError").textContent = error.message;
  note("Output stopped · " + error.message, true);
  status();
}
async function send(key, action = "show") {
  if (!armed()) {
    if (action === "show") draw(key, key === shown ? { melt, hue } : {});
    else draw(shown, action === "reset" ? {} : { melt: action === "melt" ? 70 : melt, hue }, action === "again");
    return;
  }
  if (transmitting) {
    pending = { key, action };
    return;
  }
  if (action === "show" && !panel.available.includes(key)) {
    note("That scene isn’t on the panel.", true);
    return;
  }
  transmitting = true;
  try {
    const next = await request("pi/cue", { key, action });
    if (armed()) {
      updatePanel(next);
      if (action === "again") draw(shown, next, true);
    }
  } catch (error) {
    outputError(error);
  } finally {
    transmitting = false;
  }
  if (pending && armed()) {
    const last = pending;
    pending = null;
    send(last.key, last.action);
  }
}
async function disarm() {
  pending = null;
  panel.armed = false;
  status();
  try {
    updatePanel(await request("pi/standby"));
    note("Disarmed · panel left on the last scene");
  } catch (error) {
    updatePanel(null);
    outputError(error);
  }
}
$("connect").onclick = () => {
  if (!local) return note("Use the Linux kit to connect the Pi.");
  if (armed()) return disarm();
  $("piError").textContent = "";
  inventory();
  $("pi").showModal();
};
$("login").onsubmit = async (e) => {
  e.preventDefault();
  $("link").disabled = true;
  $("piError").textContent = "Checking the Pi…";
  try {
    const address = $("address").value;
    const result = await request("pi/connect", { address, password: $("password").value });
    $("password").value = "";
    store("address", address);
    updatePanel(result);
    $("piError").textContent = "";
  } catch (error) {
    $("piError").textContent = error.message;
  } finally {
    $("link").disabled = false;
  }
};
$("arm").onclick = async () => {
  if (demo || !panel || transmitting) return;
  transmitting = true;
  $("arm").disabled = true;
  pending = null;
  $("piError").textContent = "Waiting for the panel…";
  try {
    const key = currentKey();
    const state = await request("pi/arm", { key, keys: [...script.cards.map((c) => c.key), key] });
    updatePanel(state);
    $("pi").close();
    if (currentKey() && currentKey() !== key) pending = { key: currentKey(), action: "show" };
    note("Armed · cues are live");
  } catch (error) {
    outputError(error);
  } finally {
    transmitting = false;
    status();
  }
  if (pending && armed()) {
    const last = pending;
    pending = null;
    send(last.key, last.action);
  }
};
$("unlink").onclick = async () => {
  try {
    await request("pi/disconnect");
  } catch (error) {
    note(error.message, true);
  }
  updatePanel(null);
  $("pi").close();
};
$("pi").onclose = () => ($("password").value = "");
$("address").value = restore("address", "chyron.local:4000");
setInterval(async () => {
  if (!panel || transmitting || polling) return;
  polling = true;
  const previous = panel,
    live = armed();
  try {
    const state = await request("pi/status");
    if (panel === previous && !transmitting && live === armed()) updatePanel(state);
  } catch (error) {
    if (panel === previous && !transmitting) {
      updatePanel(null);
      outputError(error);
    }
  } finally {
    polling = false;
  }
}, 2500);

// Playback. Starting a demo always requires the physical panel to be disarmed.
function transport() {
  document.body.dataset.running = running;
  $("micState").textContent = running ? "Listening" : demo ? "Demo" : local ? "Mic off" : "Preview";
  $("listen").disabled = starting;
  const active = demo || running;
  button(
    "listen",
    starting
      ? "Starting…"
      : demo
        ? "Pause demo"
        : running
          ? "Stop listening"
          : local
            ? "Start listening"
            : "Run demo",
    active ? "stop" : local ? "mic" : "play",
  );
  pressed("listen", active);
  pressed("demo", demo);
  button("demo", demo ? "Pause" : "Run demo", demo ? "pause" : "play");
  $("engine").disabled = $("device").disabled = $("automatic").disabled = !!mic || demo;
  if (!local) $("engine").disabled = $("device").disabled = true;
  status();
}
async function stop() {
  const old = mic;
  mic = null;
  demo = false;
  running = false;
  playing = false;
  desktopReady = false;
  clearTimeout(demoTimer);
  clearTimeout(desktopTimer);
  for (const b of $("meter").children) b.style.height = "";
  transport();
  inventory();
  if (old) {
    try {
      await old.stop();
    } catch (error) {
      note(error.message, true);
    }
  }
}
function fail(error) {
  stop();
  note(
    error.name === "NotAllowedError"
      ? "Allow microphone access in this browser, then start listening again."
      : error.name === "NotFoundError"
        ? "No microphone found. Check the device in Settings."
        : error.message,
    true,
  );
}
function timer() {
  if (playing) {
    const now = performance.now();
    elapsed += (now - tick) / 1000;
    tick = now;
    $("elapsed").textContent = clock(elapsed);
  }
}
setInterval(timer, 250);
function startTimer() {
  playing = true;
  tick = performance.now();
}
function playDemo() {
  if (demo) return stop();
  if (armed() || mic || starting) return;
  if (cursor.end) rewind();
  demo = true;
  transport();
  updatePosition(cursor.index);
  startTimer();
  const step = () => {
    if (!demo) return;
    follow(cursor.index + 1);
    if (demo) demoTimer = setTimeout(step, 60000 / options.pace);
  };
  demoTimer = setTimeout(step, 60000 / options.pace);
}
function listenResult(result) {
  if (result.text) $("heard").textContent = "Heard · " + result.text.slice(-68);
  const match = interpreter.process(result, script, cursor.index);
  if (!running || seeking || (native() && !desktopReady)) return;
  if (match.missed) note("Cue unclear · pause and repeat “Chiron, …”", true);
  if (match.action) command(match.action);
  else if (!native() && match.index !== cursor.index) follow(match.index);
}
async function pollDesktop(source) {
  if (mic !== source) return;
  if (!seeking) {
    try {
      const state = await request("mic/vocal");
      if (mic !== source) return;
      if (!state.listening && !state.countingDown) throw Error("Listening ended in Vocal Teleprompter.");
      desktopReady = state.listening && !state.paused;
      $("micState").textContent = state.countingDown ? "Count-in" : state.paused ? "Paused" : "Listening";
      if (!seeking && desktopReady) follow(state.spokenWords);
    } catch (error) {
      if (mic === source) fail(error);
      return;
    }
  }
  desktopTimer = setTimeout(() => pollDesktop(source), 200);
}
async function listen() {
  if (starting) return;
  if (demo || mic) return stop();
  if (!local) return playDemo();
  if (cursor.end) rewind();
  starting = true;
  interpreter = new Interpreter();
  const source = (mic = new Microphone(
    listenResult,
    (level) => {
      for (const [i, b] of [...$("meter").children].entries())
        b.style.height = 4 + Math.min(22, level * 230) * (1 - 0.13 * Math.abs(3 - i)) + "px";
    },
    fail,
  ));
  transport();
  try {
    await source.start(options.device, script, cursor.frontier + 1, native());
    if (mic !== source) return;
    running = true;
    startTimer();
    if (native()) pollDesktop(source);
    devices();
  } catch (error) {
    fail(error);
  } finally {
    starting = false;
    transport();
  }
}
function rewind() {
  elapsed = 0;
  $("elapsed").textContent = "00:00";
  if (held) {
    held = false;
    button("hold", "Hold", "pause");
    pressed("hold", false);
  }
  jump(0);
}
$("listen").onclick = listen;
$("demo").onclick = playDemo;
$("prev").onclick = () => jump(cursor.frontier - 1);
$("next").onclick = () => jump(cursor.frontier + 1);
$("again").onclick = () => command("again");
$("hold").onclick = () => hold(!held);
$("rewind").onclick = rewind;
window.addEventListener("pagehide", () => {
  if (panel) request("pi/disconnect", {}, true).catch(() => {});
  panel = null;
  pending = null;
  stop();
});

// Editing and local drafts.
function load(data) {
  script = parse(data.text, scenes);
  current = data;
  cursor = new Cursor(script);
  held = false;
  pressed("hold", false);
  button("hold", "Hold", "pause");
  renderScript();
  draw(card().scene);
  elapsed = 0;
  $("elapsed").textContent = "00:00";
}
function setEditor(data) {
  $("text").value = data.text;
  $("name").value = data.title;
  $("text").setSelectionRange(0, 0);
  validate();
}
function validate() {
  try {
    const result = parse($("text").value, scenes);
    $("editInfo").textContent =
      result.words.length +
      " words · " +
      result.cards.length +
      " cues · " +
      clock((result.words.length * 60) / options.pace) +
      " est.";
    $("editInfo").dataset.error = false;
    $("apply").disabled = false;
  } catch (error) {
    $("editInfo").dataset.error = true;
    $("editInfo").textContent = error.message;
    $("apply").disabled = true;
  }
}
function library() {
  const search = $("search").value.toLowerCase();
  $("catalog").replaceChildren();
  const entries = [...scenes.entries()].sort(([a, item], [b, other]) => {
    const rank = (k) => (panel && !panel.available.includes(k) ? 2 : k.startsWith("stack-") ? 0 : 1);
    return rank(a) - rank(b) || item.name.localeCompare(other.name);
  });
  for (const [key, item] of entries) {
    if (!(key + " " + item.name + " " + (item.group || "")).toLowerCase().includes(search)) continue;
    const b = row(key, item.name);
    if (panel && !panel.available.includes(key)) {
      b.classList.add("missing");
      b.title = "Preview only · unavailable on this panel";
    }
    b.onclick = () => {
      const input = $("text"),
        text = input.value;
      const offset = text.lastIndexOf("\n", input.selectionStart - 1) + 1;
      const line = text.slice(offset).split("\n")[0];
      const replace = /^\[chiron\b/i.test(line.trim());
      input.setRangeText(
        "[CHIRON " + key + "]" + (replace ? "" : "\n"),
        offset,
        replace ? offset + line.length : offset,
        "end",
      );
      input.focus();
      validate();
    };
    $("catalog").append(b);
  }
}
$("edit").onclick = () => {
  if (armed()) return;
  stop();
  setEditor(current);
  $("search").value = "";
  library();
  $("editor").showModal();
};
$("text").oninput = validate;
$("apply").onclick = () => {
  const data = { title: $("name").value.trim() || "Untitled take", text: $("text").value };
  load(data);
  store("draft", data);
  $("editor").close();
};
$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  if (file.size > 500000) {
    $("editInfo").textContent = "Choose a plain text file under 500 KB.";
    return;
  }
  setEditor({ title: file.name.replace(/\.(txt|md)$/i, ""), text: await file.text() });
  $("file").value = "";
};
$("download").onclick = () => {
  const link = el("a");
  link.download = ($("name").value || "Chiron") + ".txt";
  link.href = URL.createObjectURL(new Blob([$("text").value], { type: "text/plain" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
};
$("sample").onclick = () => setEditor(sample);
$("search").oninput = library;

async function devices() {
  if (!local || !navigator.mediaDevices) return;
  try {
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default",
    );
    $("device").replaceChildren(new Option("System default", ""));
    for (const d of inputs) $("device").add(new Option(d.label || "Microphone", d.deviceId));
    $("device").value = inputs.some((d) => d.deviceId === options.device) ? options.device : "";
    if (inputs.length && !$("device").value) options.device = "";
  } catch {
    note("No microphone list available.", true);
  }
}
function settings() {
  $("engine").value = options.engine;
  $("engineNote").textContent = native()
    ? "Enable the AI connector and Voice mode in Vocal 1.9. Starting loads this script into its library. Select the mic there too. Pickups go to card starts."
    : "English speech stays on this laptop. The desktop option is available when Vocal Teleprompter 1.9 is installed.";
  $("automatic").value = options.mode;
  $("mode").querySelector("span").textContent = auto() ? "Auto cues" : "Spoken cues";
  $("explainMode").textContent = auto()
    ? "The final word of each passage cues the next scene. Hold keeps the current scene while you read."
    : "The prompter waits at each cue for your command. Leave a pause before and after the phrase. Demos always advance automatically.";
  $("eyeline").value = options.eye;
  $("eyeValue").textContent = options.eye + "%";
  $("pace").value = options.pace;
  $("wpmValue").textContent = options.pace + " wpm";
}
function preference(key, value) {
  options[key] = value;
  store("settings", options);
  settings();
}
$("settings").onclick = $("mode").onclick = () => {
  settings();
  devices();
  $("preferences").showModal();
};
$("engine").onchange = (e) => preference("engine", e.target.value);
$("device").onchange = (e) => preference("device", e.target.value);
$("automatic").onchange = (e) => {
  preference("mode", e.target.value);
  renderScript();
};
$("eyeline").oninput = (e) => {
  preference("eye", Number(e.target.value));
  stylePaper();
};
$("pace").oninput = (e) => {
  preference("pace", Number(e.target.value));
  $("length").textContent = "/ " + clock((script.words.length * 60) / options.pace);
};
function resize(delta) {
  preference("size", Math.min(110, Math.max(22, parseFloat(getComputedStyle($("script")).fontSize) + delta)));
  stylePaper();
}
$("smaller").onclick = () => resize(-4);
$("larger").onclick = () => resize(4);
$("mirror").onclick = () => pressed("mirror", document.body.classList.toggle("mirrored"));
function focus(value) {
  document.body.classList.toggle("focus", value);
  pressed("focus", value);
  $("focusStatus").hidden = !value;
  if (value) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  stylePaper();
}
$("focus").onclick = () => focus(!document.body.classList.contains("focus"));
$("focusStatus").onclick = () => focus(false);
document.onfullscreenchange = () => {
  if (!document.fullscreenElement) focus(false);
};
$("help").onclick = () => $("guide").showModal();
$("how").textContent = local
  ? "Run demo to watch the cues without speaking. For a take, start listening and read at your own pace."
  : "This is the browser rehearsal. The Linux kit adds local speech recognition and the Pi connection.";
for (const close of document.querySelectorAll(".close")) close.onclick = () => close.closest("dialog").close();
document.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]") || e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
  const key = e.key.toLowerCase();
  const actions = {
    " ": "listen",
    arrowleft: "prev",
    pageup: "prev",
    arrowright: "next",
    pagedown: "next",
    home: "rewind",
    h: "hold",
    r: "again",
    d: "demo",
    m: "mirror",
    f: "focus",
    e: "edit",
    "?": "help",
    "=": "larger",
    "+": "larger",
    "-": "smaller",
  };
  if (key === "escape") focus(false);
  if (actions[key]) {
    e.preventDefault();
    $(actions[key]).click();
  }
});

if (!local) {
  $("demo").hidden = true;
  $("connect").hidden = true;
  $("status").textContent = "Browser rehearsal";
  $("micState").textContent = "Preview";
}
try {
  load(restore("draft", sample));
} catch {
  load(sample);
}
settings();
transport();
