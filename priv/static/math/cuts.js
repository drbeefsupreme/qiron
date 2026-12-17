"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const canvas = $("picture"),
    ctx = canvas.getContext("2d", { alpha: false });
  const archive = document.body.hasAttribute("data-archive");
  const films = new Map();
  const two = (n) => String(n).padStart(2, "0");
  let shots,
    index = 0,
    frame = 0,
    start = 0,
    active,
    request = 0;
  let original = false,
    reel = false,
    running = !matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Cache just enough for switching versions and starting the next shot.
  function film(path) {
    if (!films.has(path)) {
      const result = window.QyronFilm(path);
      result.catch(() => films.delete(path));
      films.set(path, result);
      if (films.size > 5) films.delete(films.keys().next().value);
    }
    return films.get(path);
  }

  function redraw(n) {
    frame = (n + 160) % 160;
    if (active) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 128, 96);
      active(ctx, Math.floor((active.duration * frame) / 160));
    }
    $("time").value = frame;
    $("seconds").textContent = (frame / 25).toFixed(2);
    $("frame").textContent = "FRAME " + String(frame).padStart(3, "0");
    const stops = shots[index].cuts;
    const nearest = stops.reduce((a, b) => (Math.abs(a[0] - frame) <= Math.abs(b[0] - frame) ? a : b));
    for (const btn of $("cuts").children) {
      if (!original && Number(btn.dataset.frame) === nearest[0]) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    }
  }

  function play(value) {
    running = value;
    start = performance.now() - frame * 40;
    $("playicon").setAttribute("d", running ? "M4 3h3v12H4zM11 3h3v12h-3z" : "M5 3l10 6-10 6z");
    $("toggle").setAttribute("aria-label", running ? "Pause" : "Play");
  }
  function freeze(n) {
    play(false);
    redraw(n);
  }
  function autoplay(on) {
    reel = on;
    $("reel").setAttribute("aria-pressed", on);
    $("reel").querySelector("span").textContent = on ? "Loop this shot" : "Play all";
    if (on) {
      if (original) version(false);
      play(true);
      preload();
    }
  }

  async function version(old) {
    const id = ++request;
    original = archive && old;
    const shot = shots[index];
    $("version").hidden = !original;
    $("before").setAttribute("aria-pressed", original);
    $("before").firstChild.textContent = original ? "Show new " : "Compare original ";
    $("warning").hidden = true;
    active = null;
    try {
      const next = await film((original ? "before/" : "math/") + shot.key + ".gif");
      if (id !== request) return;
      active = next;
      redraw(frame);
      play(running);
    } catch {
      if (id !== request) return;
      $("warning").textContent = "Couldn’t load this animation. Select a shot to retry.";
      $("warning").hidden = false;
    }
  }
  function preload() {
    if (reel) film("math/" + shots[(index + 1) % shots.length].key + ".gif").catch(() => {});
  }

  function select(i) {
    index = (i + shots.length) % shots.length;
    frame = 0;
    const shot = shots[index];
    $("counter").textContent = "Shot " + two(index + 1) + " / " + two(shots.length);
    $("title").textContent = shot.name;
    document.title = shot.name + " · It’s the Mathpocalypse";
    canvas.setAttribute("aria-label", shot.name);
    $("intro").textContent = shot.intro;
    $("cue").textContent = shot.month + " · " + shot.time;
    $("solo").href = "math/" + shot.key + ".gif";
    $("solo").querySelector("span").textContent = "Download " + shot.key + ".gif";
    $("designer").href = (archive ? "booth.html" : "") + "?rehearse&cue=" + shot.key;
    for (const b of $("gallery").children) {
      if (b.dataset.key === shot.key) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
    $("cuts").replaceChildren();
    for (const [n, desc, symbol] of shot.cuts) {
      const b = document.createElement("button");
      b.className = "cut";
      b.dataset.frame = n;
      const label = document.createElement("span"),
        formula = document.createElement("em");
      label.textContent = (n / 25).toFixed(2) + " s";
      formula.textContent = symbol;
      b.append(document.createElement("i"), label, desc, formula);
      b.onclick = () => {
        if (original) version(false);
        freeze(n);
      };
      $("cuts").append(b);
    }
    version(false);
    preload();
  }
  function tick() {
    if (running && active) {
      const n = Math.floor((performance.now() - start) / 40);
      if (reel && n >= 160) select(index + 1);
      else if (n % 160 !== frame) redraw(n);
    }
    requestAnimationFrame(tick);
  }
  // The same short Markdown notes travel with the SD pack. Keep prose as text nodes.
  function paragraph(text) {
    if (text.startsWith("```")) {
      const pre = document.createElement("pre");
      pre.textContent = text.slice(3, -3).trim();
      return pre;
    }
    const p = document.createElement("p");
    let offset = 0;
    for (const match of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g)) {
      const [raw, label, href, strong, code] = match;
      const node = document.createElement(href ? "a" : strong ? "strong" : "code");
      node.textContent = label || strong || code;
      if (href) {
        node.href = href;
        node.target = "_blank";
        node.rel = "noopener noreferrer";
      }
      p.append(text.slice(offset, match.index), node);
      offset = match.index + raw.length;
    }
    p.append(text.slice(offset));
    return p;
  }
  async function readNotes() {
    const shot = shots[index];
    const modal = $("notes"),
      proof = $("proof");
    const resume = running;
    play(false);
    modal.onclose = () => play(resume);
    $("subject").textContent = shot.name;
    proof.textContent = "Loading…";
    modal.showModal();
    modal.scrollTop = 0;
    try {
      const file = await fetch("math/notes/" + shot.renderer + ".md");
      if (!file.ok) throw new Error();
      const body = (await file.text()).split("<!-- " + shot.key + " -->")[1].split("<!--")[0];
      if (shots[index] === shot) {
        proof.replaceChildren(
          ...body
            .trim()
            .split(/\n\s*\n/)
            .slice(1)
            .map(paragraph),
        );
      }
    } catch {
      if (shots[index] === shot) proof.textContent = "Couldn’t load the notes. Close and reopen to retry.";
    }
  }

  function bind() {
    $("read").onclick = readNotes;
    $("close").onclick = () => $("notes").close();
    $("before").hidden = !archive;
    $("before").onclick = () => {
      autoplay(false);
      version(!original);
    };
    $("toggle").onclick = canvas.onclick = () => play(!running);
    $("prev").onclick = () => select(index - 1);
    $("next").onclick = () => select(index + 1);
    $("stepback").onclick = () => freeze(frame - 1);
    $("stepforward").onclick = () => freeze(frame + 1);
    $("time").oninput = () => freeze(+$("time").value);
    $("full").onclick = () =>
      document.fullscreenElement ? document.exitFullscreen() : canvas.requestFullscreen();
    if (!document.fullscreenEnabled) $("full").hidden = true;
    $("reel").onclick = () => {
      autoplay(!reel);
      window.scrollTo(0, 0);
    };
    document.addEventListener("keydown", (e) => {
      if ($("notes").open || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.code === "Space") {
        e.preventDefault();
        play(!running);
      }
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        freeze(frame + (e.key === "ArrowRight" ? 1 : -1));
      }
      if (e.key === "[") select(index - 1);
      if (e.key === "]") select(index + 1);
      if (e.key.toLowerCase() === "f") $("full").click();
      if (archive && e.key.toLowerCase() === "b") $("before").click();
    });
  }

  async function init() {
    const bank = await (await fetch("math/catalog.json")).json();
    shots = bank.filter((x) => x.renderer);
    for (const [i, s] of shots.entries()) {
      const tile = document.createElement("button");
      tile.className = "tile";
      tile.dataset.key = s.key;
      const img = document.createElement("img"),
        label = document.createElement("span");
      img.alt = "";
      img.src = "math/posters/" + s.key + ".png";
      label.className = "mono";
      label.textContent = two(i + 1) + "  ·  " + s.time;
      tile.append(img, label, s.name);
      tile.onclick = () => {
        autoplay(false);
        select(i);
        window.scrollTo(0, 0);
      };
      $("gallery").append(tile);
    }
    bind();
    const key = new URLSearchParams(location.search).get("cue") || "collision";
    select(
      Math.max(
        0,
        shots.findIndex((s) => s.key === key),
      ),
    );
    tick();
  }
  init().catch(() => {
    $("warning").textContent = "Couldn’t open the shot list.";
    $("warning").hidden = false;
  });
})();
