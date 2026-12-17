"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const rehearsal = query.has("rehearse") || document.body.hasAttribute("data-rehearsal");
  const shoot = query.has("shoot") || document.body.hasAttribute("data-shoot");
  const output = query.has("output");
  const glyphs = {
    download: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
    external: "M14 3h7v7m0-7L10 14m0-9H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-5",
    keyboard:
      "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8",
    monitor: "M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2M8 21h8m-4-3v3",
    search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6",
    bookmark: "M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5z",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    expand: "M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6",
    prev: "M19 12H5m7-7-7 7 7 7",
    next: "M5 12h14m-7-7 7 7-7 7",
    take: "M3 6h2l6 6-6 6H3l6-6zM12 6h2l6 6-6 6h-2l6-6z",
    layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
    save: "M4 3h12l5 5v13H3V3h1m3 0v6h9V3m-9 18v-8h10v8",
    plus: "M12 4v16M4 12h16",
    close: "M6 6l12 12M6 18 18 6",
    up: "m6 15 6-6 6 6",
    down: "m6 9 6 6 6-6",
    sliders: "M3 5h9m4 0h5M3 12h3m4 0h11M3 19h10m4 0h4M12 3v4h4V3zM6 10v4h4v-4zm7 7v4h4v-4z",
    drop: "M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12ZM9 14q0 2 2 3",
    hue: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 2v10l9 4m-9-4-8 5",
    sun: "M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M20 4l-1.5 1.5m-13 13L4 20",
    reset: "M3 4v6h6M4 9a9 9 0 1 1 0 7",
    recall: "M4 10h11q5 0 5 5t-5 5H9m1-16-6 6 6 6",
    bolt: "M14 1 4 14h7l-1 9 10-13h-7z",
    crack: "M4 6l6 4-2 4 6-1-1 8m-3-11 6-7m-2 10 6 4M2 21l6-7",
    stars: "m15 2 2 5 5 2-5 2-2 5-2-5-5-2 5-2zM8 14l-6 6m9-4-5 6m0-11-4 4",
    grip: "M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1",
    text: "M4 7V4h16v3m-8-3v16M8 20h8",
    sd: "M8 2h10q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V7zM9 6v4m4-4v4m4-4v4",
    edit: "m4 15 12-12 5 5-12 12-6 1zM13 6l5 5",
  };
  function svg(name) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS(node.namespaceURI, "path");
    node.setAttribute("viewBox", "0 0 24 24");
    node.setAttribute("aria-hidden", "true");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", name === "grip" ? 4 : 1.8);
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", glyphs[name]);
    node.append(path);
    return node;
  }
  function make(tag, cls, copy) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (copy) node.textContent = copy;
    return node;
  }
  function button(label, icon, click) {
    const node = make("button", "icon");
    node.title = label;
    node.setAttribute("aria-label", label);
    node.append(svg(icon));
    node.onclick = click;
    return node;
  }
  function pressed(el, active) {
    el.setAttribute("aria-pressed", String(active));
  }
  async function api(path, cmd) {
    const response = await fetch(
      "/api/" + path,
      cmd
        ? {
            method: "POST",
            headers: { "content-type": "application/json", "x-qiron": "1" },
            body: JSON.stringify(cmd),
          }
        : { cache: "no-store" },
    );
    if (!response.ok) throw Error((await response.text()) || "Controller unavailable");
    return response.json();
  }

  const original = {
    sd: "SD card GIF",
    beef: "Dr. Beef Supreme",
    crow: "Dr. Crow",
    daniel: "Daniel",
    santa: "Santa",
    intro: "Telethon intro",
    peter: "Peter Thiel",
    buffett: "Warren Buffett",
    snake: "Solid Snake",
    chart: "Candlestick chart",
    price: "Price",
    interest: "Open interest",
    ticker: "Stock ticker",
    callin: "Call-in banner",
    join: "Audience banner",
    leader: "Leaderboard",
    rekt: "Liquidations",
  };
  const lines = {
    line1: "Middle scroll",
    line2: "Top scroll",
    line3: "Bottom scroll",
    line4: "Left scroll",
    line5: "Right scroll",
    lineF: "Feature scroll",
  };
  const folders = {
    gifM: "math",
    gifT: "transparent",
    gifK: "koyaanisqatsi",
    gifO: "obama",
    gifF: "flag",
    gifD: "drugs",
    gifJ: "joker",
    gifS: "spooky",
    gifB: "subgenius",
    gifA: "aj",
    gifP: "blue",
    gifH: "hank",
  };
  const pad = (n) => String(n).padStart(2, "0");
  const artKey = (id) => id.replace(/^math-(sd-)?/, "");
  const base = (id) => (id.startsWith("math-sd-") ? "math-sd-" : "math-");
  const custom = (id) => id.startsWith("stack-");
  const match = (s, filter) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().includes(filter);
  let bank,
    request,
    preview,
    air,
    model,
    live,
    scenes = [],
    category = "All",
    editor,
    lastStack;
  let group = "Overlays",
    editLive = false,
    dragging,
    updating = false,
    refreshId = 0,
    busy = false;
  let virtual = false,
    activeId,
    cueTime = 0,
    lastList,
    failureTimer;
  const items = new Map();

  const script = new Map();
  let v4, loaded, inventory;

  function onBoard(id) {
    if (id.startsWith("math-")) {
      const art = items.get(artKey(id));
      return loaded ? loaded.has(art?.id) && base(id) === "math-" : art?.group !== "Shoot";
    }
    return !loaded || !["sd", "crow", "daniel", "santa", "intro", "peter", "buffett", "snake"].includes(id);
  }

  function useInventory(draft) {
    const ids = draft.flash_ids || (shoot && (rehearsal || draft.status !== "connected") ? v4 : null);
    const signature = JSON.stringify(ids);
    if (signature === inventory) return;
    inventory = signature;
    loaded = ids && new Set(ids);
    const hasScript = loaded && bank.some((i) => i.group === "Shoot" && loaded.has(i.id));
    const complete = hasScript && [...script.values()].every((i) => loaded.has(i.id));
    const tabs = $("categories").children;
    tabs[1].textContent = hasScript ? "V4" : "Timeline";
    tabs[1].title = hasScript ? "Shooting order" : "All timeline shots";
    category = complete ? "V4" : "All";
    for (const b of tabs) pressed(b, b.textContent === category);
    $("edition").disabled = !!loaded;
    $("edition").options[0].textContent = loaded ? "Flash" : "Layered";
    if (loaded) $("edition").value = "math-";
    $("splices").hidden = !!loaded;
    $("search").value = "";
    lastList = null;
  }

  function thumb(keys) {
    const box = make("div", "thumb");
    for (const key of keys) {
      if (items.has(key)) {
        const image = make("img");
        image.loading = "lazy";
        image.alt = "";
        image.src =
          "math/" + (items.get(key).group === "Portraits" ? key + ".gif" : "posters/" + key + ".png");
        box.append(image);
      } else box.append(svg(key in lines ? "text" : key === "sd" ? "sd" : "layers"));
    }
    return box;
  }

  function showBank() {
    const term = $("search").value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const saved = model.presets.filter((i) => custom(i.id) && (!i.widgets || i.widgets.every(onBoard)));
    const signature = JSON.stringify([term, category, saved]);
    if (signature !== lastList) {
      lastList = signature;
      const source =
        category === "V4"
          ? [...script.values()]
          : [...bank, ...saved.map((i) => ({ ...i, group: "Saved scenes" }))];
      scenes = source.filter(
        (i) =>
          i.group !== "Overlays" &&
          (!i.key || (i.layers || [i.key]).every((k) => onBoard("math-" + k))) &&
          (category === "V4" ||
            category === "All" ||
            category === i.group ||
            (category === "Gags" && i.group === "Shoot")) &&
          match([i.name, i.month, i.time, i.note, i.key].join(" "), term),
      );
      $("count").textContent = scenes.length;
      const list = $("list");
      list.replaceChildren();
      if (!scenes.length)
        list.append(
          make(
            "p",
            "empty",
            category === "Saved scenes" && !saved.length
              ? "Use Save as above the preview to keep a copy here."
              : "No matching scenes.",
          ),
        );
      scenes.forEach((item, index) => {
        const b = make("button", "item");
        b.dataset.key = item.key || item.id;
        const caption = make("div", "caption");
        caption.append(
          make("strong", "", item.name),
          make(
            "small",
            "",
            item.key
              ? item.time && (category === "V4" || item.group === "Timeline")
                ? item.time + "  ·  " + item.month
                : ["Gags", "Shoot"].includes(item.group)
                  ? "GAG"
                  : "PORTRAIT"
              : "SAVED",
          ),
        );
        b.append(thumb(item.layers || [item.key]), caption, make("span", "index", pad(index + 1)));
        b.title = item.name;
        b.onclick = () => select(item);
        list.append(b);
      });
      list.scrollTop = 0;
    }
    const key = artKey(activeId);
    for (const b of $("list").querySelectorAll(".item")) {
      if (b.dataset.key === key) {
        if (!b.hasAttribute("aria-current")) {
          b.setAttribute("aria-current", "true");
          const list = $("list"),
            bounds = list.getBoundingClientRect(),
            target = b.getBoundingClientRect();
          if (target.top < bounds.top) list.scrollTop += target.top - bounds.top - 5;
          if (target.bottom > bounds.bottom) list.scrollTop += target.bottom - bounds.bottom + 5;
        }
      } else b.removeAttribute("aria-current");
    }
    $("prev").disabled = $("next").disabled = !scenes.length;
  }
  function select(item) {
    if (!item) return;
    const id = item.key ? $("edition").value + item.key : item.id;
    if (id !== model.preset_id) send({ preset: id });
  }
  function step(direction) {
    const n = scenes.findIndex((i) => (i.key || i.id) === artKey(activeId));
    select(scenes[n === -1 ? 0 : (n + direction + scenes.length) % scenes.length]);
  }

  function drawLayers(widgets) {
    const sig = JSON.stringify([widgets, model.gif.file, virtual]);
    if (sig === lastStack) return;
    lastStack = sig;
    const list = $("layers");
    list.replaceChildren();
    const stack = [...widgets].reverse();
    const move = (from, to) => {
      const next = stack.slice();
      const [part] = next.splice(from, 1);
      next.splice(to, 0, part);
      send({ widgets: next.reverse() });
    };
    stack.forEach((id, i) => {
      const item = items.get(artKey(id));
      const name = item?.layer || item?.name || original[id] || lines[id] || id;
      const row = make("li", "layer");
      row.draggable = true;
      row.dataset.id = id;
      const grip = make("div", "grip");
      grip.append(svg("grip"));
      const caption = make(
        "span",
        "",
        id === "sd" && model.gif.file ? model.gif.file.split("/").pop() : name,
      );
      caption.title = caption.textContent;
      const order = make("div", "order");
      const up = button("Bring " + name + " forward", "up", () => move(i, i - 1));
      const down = button("Send " + name + " back", "down", () => move(i, i + 1));
      up.disabled = i === 0;
      down.disabled = i === stack.length - 1;
      order.append(up, down);
      row.append(grip, thumb([artKey(id)]), caption);
      if (id in lines || id === "sd") row.append(button("Edit " + name, "edit", () => openEditor(id)));
      const remove = button("Remove " + name, "close", () =>
        send({ widgets: widgets.filter((key) => key !== id) }),
      );
      remove.classList.add("remove");
      row.append(order, remove);
      row.ondragstart = (event) => {
        dragging = i;
        event.dataTransfer.setData("text/plain", id);
        event.dataTransfer.effectAllowed = "move";
      };
      row.ondragover = (event) => {
        if (dragging == null) return;
        event.preventDefault();
        row.classList.add("drop");
      };
      row.ondragleave = row.ondragend = () => row.classList.remove("drop");
      row.ondrop = (event) => {
        event.preventDefault();
        row.classList.remove("drop");
        if (dragging != null && dragging !== i) move(dragging, i);
      };
      list.append(row);
    });
    $("stackHint").textContent = !stack.length
      ? "Empty stack · black output"
      : stack.some((id, i) => ["sd", "intro"].includes(id) && i !== stack.length - 1)
        ? "A full-screen layer covers the layers below it."
        : stack.includes("sd") && !model.sd_widgets
          ? "Custom SD media plays on the panel only."
          : stack.length > 1
            ? "Front to back"
            : "";
    $("add").disabled = virtual || stack.length >= 23;
  }

  function openLayers() {
    if ($("add").disabled) return;
    $("layerSearch").value = "";
    choices();
    $("drawer").showModal();
    $("layerSearch").focus();
  }
  function choices() {
    const term = $("layerSearch").value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const all = [
      ...bank.map((i) => ({ id: "math-" + i.key, name: i.layer || i.name, group: i.group })),
      ...Object.entries(lines).map(([id, name]) => ({ id, name, group: "Text" })),
      ...Object.entries(original).map(([id, name]) => ({ id, name, group: "Booth" })),
    ];
    const list = $("choices");
    list.replaceChildren();
    for (const layer of all) {
      if (!onBoard(layer.id)) continue;
      if (layer.group === "Shoot") layer.group = "Gags";
      if (term ? !match(layer.name + " " + layer.id, term) : layer.group !== group) continue;
      const choice = make("button", "choice");
      choice.append(thumb([artKey(layer.id)]), make("span", "", layer.name));
      choice.disabled = model.widgets.includes(layer.id);
      choice.onclick = () => {
        $("drawer").close();
        if (layer.id in lines || layer.id === "sd") openEditor(layer.id);
        else {
          const widgets = [...model.widgets];
          if (
            layer.id === "intro" ||
            layer.id === "math-cosmos" ||
            layer.id === "math-grid" ||
            layer.id === "math-rain" ||
            layer.id === "math-burst"
          )
            widgets.unshift(layer.id);
          else widgets.push(layer.id);
          send({ widgets });
        }
      };
      list.append(choice);
    }
    if (!list.childElementCount) list.append(make("p", "empty", "No matching layers."));
  }

  function fileHint() {
    const folder = folders[$("folder").value];
    $("file").placeholder = folder === "math" ? "knot.gif" : "Leave empty to cycle";
    $("filepath").textContent =
      "/gifs/" + folder + "/" + ($("file").value || (folder === "math" ? "knot.gif" : ""));
  }
  function openEditor(id) {
    editor = id;
    $("nameField").hidden = id !== "copy";
    $("lineFields").hidden = !(id in lines);
    $("sdFields").hidden = id !== "sd";
    $("editError").textContent = "";
    $("submit").textContent = id === "copy" ? "Save copy" : "Apply to draft";
    $("editTitle").textContent = lines[id] || (id === "sd" ? "SD card GIF" : "Save as");
    if (id in lines) {
      const row = model.layers[Object.keys(lines).indexOf(id)];
      $("text").value = row.text;
      $("speed").value = row.speed;
    } else if (id === "sd") {
      $("folder").value = model.widgets.includes("sd") ? model.gif.preset : "gifM";
      $("file").value = model.widgets.includes("sd") ? model.gif.file.split("/").pop() : "";
      fileHint();
    } else $("name").value = "";
    $("edit").showModal();
    $(id === "copy" ? "name" : id === "sd" ? "file" : "text").focus();
  }

  async function commit(event) {
    event.preventDefault();
    const commands = [];
    if (editor !== "copy" && !model.widgets.includes(editor)) {
      commands.push({ widgets: editor === "sd" ? [editor, ...model.widgets] : [...model.widgets, editor] });
    }
    if (editor in lines) {
      const layer = Object.keys(lines).indexOf(editor) + 1;
      if (new TextEncoder().encode($("text").value).length > 32767) {
        $("editError").textContent = "Use at most 32,767 bytes of text.";
        return;
      }
      commands.push({ layer, text: $("text").value }, { layer, speed: Number($("speed").value) });
    } else if (editor === "sd") {
      const preset = $("folder").value;
      const file = $("file").value.trim() || (preset === "gifM" ? "knot.gif" : "");
      if (file && (!/^[^.][^/\\]*\.gif$/i.test(file) || file.includes("/") || file.includes("\\"))) {
        $("editError").textContent = "Enter a GIF filename without its folder.";
        return;
      }
      commands.push({ gif: { preset, file: file ? "/gifs/" + folders[preset] + "/" + file : "" } });
    } else {
      const name = $("name").value.trim();
      if (!name) return $("name").focus();
      commands.push({ save_as: name });
    }
    $("submit").disabled = true;
    if (await send(...commands)) {
      $("edit").close();
      if (editor === "copy") $("categories").lastElementChild.click();
    }
    $("submit").disabled = false;
  }

  const faders = ["melt", "hue", "brightness"];
  function level(id, n) {
    const percent = Math.round((100 * n) / Number($(id).max)) + "%";
    $(id).style.setProperty("--progress", percent);
    $(id).nextElementSibling.value = percent;
  }
  function updateFaders() {
    pressed($("editDraft"), !editLive);
    pressed($("editLive"), editLive);
    $("ramp").textContent = editLive ? "On air · 15s fade" : "15s fade on air";
    for (const id of faders) {
      const value =
        editLive && id !== "brightness"
          ? model["live_" + id]
          : id === "brightness" && editLive
            ? live.brightness
            : model[id];
      $(id).disabled = (editLive && id === "brightness") || (!editLive && virtual);
      $(id).value = value;
      level(id, value);
    }
    $("clear").disabled = virtual && !editLive;
  }

  function draftScene() {
    return { ...model, screen_cue: null, splice_seconds: 0, restart_at: null };
  }
  function show() {
    const key = artKey(activeId);
    const item = (loaded && script.get(key)) || items.get(key);
    const name = item?.name || model.preset_name;
    if (!loaded && !custom(activeId)) $("edition").value = base(activeId);
    $("source")
      .querySelector("svg")
      .replaceWith(svg($("edition").value === "math-" ? "layers" : "sd"));
    $("title").textContent = name;
    $("time").textContent = item?.time ? item.time + " · " + item.month : item ? "GAG" : "SAVED";
    $("prompt").textContent = item?.note || "Saved scene. Adjustments stay with this copy.";
    $("airTitle").textContent = live.preset_name;
    $("airTitle").title = live.preset_name;
    $("recall").disabled =
      live.preset_id === model.preset_id ||
      !live.widgets.every(onBoard) ||
      !(custom(live.preset_id) || live.preset_id.startsWith("math-"));
    $("reset").disabled = virtual || !item;
    $("save").disabled = virtual;
    $("layers").inert = virtual;
    $("connection").textContent = rehearsal
      ? "Rehearsal"
      : model.status === "connected"
        ? loaded
          ? "Flash connected"
          : "Panel connected"
        : "Panel offline";
    $("status").className = !rehearsal && model.status === "connected" ? "connected" : "";
    $("interval").value = model.splice_seconds || 0;
    if (model.splice_seconds) $("splices").open = true;
    const cue = model.screen_cue;
    cueTime = cue ? Date.now() + 10000 - cue.elapsed_ms : 0;
    for (const name of ["crack", "stars"]) $(name).classList.toggle("active", cue?.kind === name);
    cueLabel();
    preview.update(draftScene());
    air.update(live);
    showBank();
    drawLayers(model.widgets);
    updateFaders();
    readiness();
  }
  function cueLabel() {
    const seconds = Math.ceil((cueTime - Date.now()) / 1000);
    $("remaining").textContent = seconds > 0 ? seconds + "s LEFT" : "10 SEC";
  }
  let available = false;
  function readiness() {
    const loaded = model.ready || model.readiness === "offline";
    const again = !model.dirty && !virtual;
    const label = virtual
      ? "Load draft"
      : again
        ? "Restart loop"
        : rehearsal || model.readiness === "offline"
          ? "Send to output"
          : "Send to panel";
    $("takeLabel").replaceChildren(svg(again ? "reset" : "take"), label);
    $("take").querySelector("kbd").textContent = again ? "R" : "Alt ↵";
    $("take").disabled = busy || !available || (!loaded && !virtual);
    $("receipt").textContent = !available
      ? "Reconnecting…"
      : busy
        ? "Updating…"
        : virtual
          ? "Load a scene to switch away from the booth draft."
          : model.error
            ? model.error
            : !loaded
              ? "Preloading panel…"
              : rehearsal
                ? "Rehearsal · browser output only"
                : model.readiness === "offline"
                  ? "Panel offline · browser output only"
                  : again
                    ? "On panel · ready for another take"
                    : "Draft ready on panel";
  }
  function alertUser(message) {
    const box = $("problem");
    box.hidden = false;
    box.textContent = message;
    clearTimeout(failureTimer);
    failureTimer = setTimeout(() => (box.hidden = true), 5000);
  }

  async function refresh() {
    const seq = ++refreshId;
    const [draft, stage] = await Promise.all([request("panel"), request("stage")]);
    if (seq !== refreshId) return;
    available = true;
    live = stage;
    model = draft;
    useInventory(draft);
    virtual = !draft.preset_id.startsWith("math-") && !custom(draft.preset_id);
    // Looking at this page should never silently change a draft in the other booth.
    activeId = virtual ? (category === "V4" ? "math-critical" : "math-knot") : draft.preset_id;
    if (virtual) {
      const item = items.get(artKey(activeId));
      model = {
        ...draft,
        widgets: (item.layers || [item.key]).map((k) => "math-" + k),
        hue: 0,
        melt: 0,
        brightness: 255,
      };
    }
    show();
  }
  async function send(...commands) {
    if (busy || !available) return false;
    busy = true;
    ++refreshId;
    readiness();
    let ok = false;
    try {
      for (const cmd of commands) await request("operator", cmd);
      ok = true;
    } catch (error) {
      if ($("edit").open) $("editError").textContent = error.message;
      else alertUser(error.message);
    } finally {
      try {
        await refresh();
      } catch {
        disconnected();
      }
      busy = false;
      readiness();
    }
    return ok;
  }
  function disconnected() {
    available = false;
    $("connection").textContent = "Reconnecting";
    $("status").className = "error";
    if (model) readiness();
  }
  async function poll() {
    if (busy || updating || dragging != null || document.querySelector("dialog[open]")) return;
    updating = true;
    try {
      await refresh();
    } catch (err) {
      disconnected();
      if (!model) alertUser(err.message);
      console.warn(err);
    } finally {
      updating = false;
    }
  }

  function full(el) {
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.().catch((error) => alertUser(error.message));
  }
  function tabs(id, set) {
    const buttons = [...$(id).children];
    for (const b of buttons)
      b.onclick = () => {
        buttons.forEach((el) => pressed(el, b === el));
        set(b.textContent || b.getAttribute("aria-label"));
      };
  }
  let touching = false;
  function bind() {
    for (const el of document.querySelectorAll("[data-icon]")) el.prepend(svg(el.dataset.icon));
    for (const close of document.querySelectorAll(".close"))
      close.onclick = () => close.closest("dialog").close();
    for (const dialog of document.querySelectorAll("dialog"))
      dialog.onclick = (e) => {
        if (e.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
          dialog.close();
      };
    $("booth").hidden = rehearsal;
    if (rehearsal) $("output").href = "?rehearse&output" + (shoot ? "&shoot" : "");
    $("search").oninput = showBank;
    $("search").onkeydown = (e) => {
      if (e.key === "Enter") {
        select(scenes[0]);
        $("search").blur();
      }
      if (e.key === "Escape") {
        $("search").value = "";
        showBank();
        $("search").blur();
      }
    };
    $("edition").onchange = () => {
      const item = items.get(artKey(activeId));
      if (item) select(item);
      else select(scenes.find((i) => i.key) || bank[0]);
    };
    tabs("categories", (value) => {
      category = value;
      $("search").value = "";
      showBank();
    });
    $("prev").onclick = () => step(-1);
    $("next").onclick = () => step(1);
    $("take").onclick = async () => {
      if (virtual) return send({ preset: activeId });
      if (model.dirty) return send({ take: model.revision });
      if (await send({ restart: model.revision })) $("receipt").textContent = "Loop restarted";
    };
    $("recall").onclick = () => send({ preset: live.preset_id });
    $("keys").onclick = () => $("help").showModal();
    $("full").onclick = () => full($("screen"));
    $("program").onclick = () => full($("program"));
    $("screen").ondblclick = $("full").onclick;
    $("grid").onclick = () => pressed($("grid"), !$("screen").classList.toggle("clean"));
    $("save").onclick = () => openEditor("copy");
    $("download").onclick = () => window.QyronExport(draftScene(), artKey(activeId));
    $("settings").onsubmit = commit;
    $("folder").onchange = $("file").oninput = fileHint;
    for (const [preset, folder] of Object.entries(folders)) $("folder").add(new Option(folder, preset));
    $("reset").onclick = () => send({ reset_math: true });
    $("add").onclick = openLayers;
    tabs("layerGroups", (value) => {
      group = value;
      $("layerSearch").value = "";
      choices();
    });
    $("layerSearch").oninput = choices;
    document.addEventListener("dragend", () => (dragging = null));
    $("editDraft").onclick = () => {
      editLive = false;
      updateFaders();
    };
    $("editLive").onclick = () => {
      editLive = true;
      updateFaders();
    };
    $("clear").onclick = () => send(editLive ? { live_fx: { melt: 0, hue: 0 } } : { melt: 0, hue: 0 });
    for (const id of faders) {
      const slider = $(id);
      slider.onpointerdown = () => {
        touching = true;
        ++refreshId;
      };
      slider.onpointercancel = slider.onlostpointercapture = () => {
        touching = false;
      };
      slider.oninput = () => {
        level(id, slider.value);
        if (!editLive) preview.update({ ...draftScene(), [id]: Number(slider.value) });
      };
      slider.onchange = () => {
        touching = false;
        const fx = { melt: Number($("melt").value), hue: Number($("hue").value) };
        send(editLive ? { live_fx: fx } : { [id]: Number(slider.value) });
      };
    }
    $("crack").onclick = () => send({ screen_cue: "crack" });
    $("stars").onclick = () => send({ screen_cue: "stars" });
    $("interval").onchange = () => send({ splice_seconds: Number($("interval").value) });
    document.addEventListener("keydown", (e) => {
      if (!model || e.ctrlKey || e.metaKey || e.repeat || document.querySelector("dialog[open]")) return;
      if (e.target.matches("input,textarea,select")) return;
      if (e.altKey && e.key === "Enter") $("take").click();
      else if (e.altKey) return;
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "/") $("search").focus();
      else if (e.key.toLowerCase() === "a") openLayers();
      else if (e.key.toLowerCase() === "r" && !model.dirty && !virtual) $("take").click();
      else if (e.key.toLowerCase() === "f") $("full").click();
      else if (e.key === "?") $("keys").click();
      else return;
      e.preventDefault();
    });
  }

  async function init() {
    bank = await (await fetch("math/catalog.json")).json();
    bank.forEach((i) => items.set(i.key, i));
    const plan = await (await fetch("math/shoot.json")).json();
    for (const [time, name, keys] of plan.scenes)
      for (const k of keys) script.set(k, { ...items.get(k), time, month: name });
    const keys = new Set([...script.keys(), ...plan.packs.v4, "black", "knot"]);
    for (const k of keys) for (const layer of items.get(k).layers || []) keys.add(layer);
    v4 = [
      4,
      ...bank.filter((i) => keys.has(i.key) || ["Portraits", "Overlays"].includes(i.group)).map((i) => i.id),
    ];
    request = rehearsal ? window.QyronRehearsal(bank, shoot) : api;
    air = window.QyronCanvas($("live"));
    if (output) {
      const picture = $("live");
      document.body.classList.add("output");
      document.body.replaceChildren(picture);
      document.title = "QYRON · Output";
      document.ondblclick = () => full(document.body);
      async function sync() {
        try {
          air.update(await request("stage"));
        } catch {
          /* keep last picture */
        }
        setTimeout(sync, 300);
      }
      sync();
      return;
    }
    preview = window.QyronCanvas($("preview"), { instantFx: true });
    document.querySelector("main").inert = true;
    bind();
    await poll();
    const cue = query.get("cue");
    if (rehearsal && items.has(cue)) await send({ preset: "math-" + cue });
    setInterval(() => {
      if (!touching) poll();
      if (model) document.querySelector("main").inert = false;
    }, 850);
    if (model) document.querySelector("main").inert = false;
    setInterval(cueLabel, 250);
  }
  init().catch((error) => alertUser(error.message));
})();
