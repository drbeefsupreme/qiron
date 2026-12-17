"use strict";

// The offline copy never contacts the operator API. It shares its program
// picture with another tab through same-origin browser storage.
window.QyronRehearsal = function (bank, shoot) {
  const key = shoot ? "qyron.math.rehearsal.v4" : "qyron.math.rehearsal.1";
  const template = (id) => {
    const sd = id.startsWith("math-sd-");
    const item = bank.find((i) => i.key === id.replace(/^math-(sd-)?/, ""));
    const art = (item.layers || [item.key]).map((k) => "math-" + k);
    return {
      preset_id: id,
      preset_name: item.name + (sd ? " (SD)" : ""),
      widgets: sd ? ["sd"] : art,
      layers: [10, 20, 40, 80, 120, 40].map((speed, i) => ({ id: i + 1, speed, text: "" })),
      melt: 0,
      hue: 0,
      brightness: 255,
      sd_widgets: sd ? art : null,
      gif: sd
        ? { preset: "gifM", file: "/gifs/math/" + item.key + ".gif", playing: true }
        : { preset: "gifT", file: "", playing: true },
    };
  };
  let fallback = {
    revision: 1,
    draft: shoot ? "math-critical" : "math-knot",
    saved: {},
    live: template("math-title"),
    dirty: true,
  };
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(key)) || structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  };
  const save = (state) => {
    fallback = structuredClone(state);
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* session only */
    }
  };

  return async function request(path, cmd) {
    const s = load();
    const d = s.saved[s.draft] || template(s.draft);
    const elapsed = Date.now() - s.cue?.time;
    const effects = {
      restart_at: s.restart,
      restart_elapsed_ms: Date.now() - s.restart,
      screen_cue: elapsed < 10000 ? { ...s.cue, elapsed_ms: elapsed } : null,
      splice_seconds: s.splice || 0,
      splice_elapsed_ms: Date.now() - s.epoch,
      splice_generation: s.epoch,
    };
    if (path === "stage") return { ...s.live, ...effects };
    if (path === "panel") {
      return {
        ...d,
        ...effects,
        revision: s.revision,
        dirty: s.dirty,
        ready: true,
        readiness: "ready",
        live_preset_id: s.live.preset_id,
        live_melt: s.live.melt,
        live_hue: s.live.hue,
        presets: Object.values(s.saved)
          .filter((item) => item.preset_id.startsWith("stack-"))
          .map((item) => ({ id: item.preset_id, name: item.preset_name, widgets: item.widgets })),
      };
    }
    if (cmd.screen_cue) {
      s.cue = { kind: cmd.screen_cue, seed: Math.floor(Math.random() * 0xffffffff), time: Date.now() };
    } else if ("splice_seconds" in cmd) {
      s.splice = cmd.splice_seconds;
      s.epoch = Date.now();
    } else if (cmd.live_fx) {
      Object.assign(s.live, cmd.live_fx);
      if (!s.dirty) s.saved[s.draft] = structuredClone(s.live);
      else if (s.live.preset_id !== s.draft) s.saved[s.live.preset_id] = structuredClone(s.live);
    } else if ("restart" in cmd) {
      if (s.dirty || cmd.restart !== s.revision) throw Error("Check your draft first.");
      s.restart = Date.now();
    } else if ("take" in cmd) {
      delete s.restart;
      if (cmd.take !== s.revision) throw Error("The draft changed. Check the preview.");
      s.live = structuredClone(d);
      s.dirty = false;
      s.revision++;
    } else {
      if (cmd.preset) s.draft = cmd.preset;
      else if (cmd.reset_math) delete s.saved[s.draft];
      else {
        if (cmd.save_as) {
          if (
            [...bank.map((i) => i.name), ...Object.values(s.saved).map((i) => i.preset_name)].some(
              (name) => name.toLowerCase() === cmd.save_as.toLowerCase(),
            )
          )
            throw Error("That name is taken.");
          s.draft = d.preset_id = "stack-" + Date.now();
          d.preset_name = cmd.save_as;
        } else if (cmd.layer) {
          const line = d.layers[cmd.layer - 1];
          if ("text" in cmd) line.text = cmd.text;
          if ("speed" in cmd) line.speed = cmd.speed;
        } else if (cmd.gif) {
          d.gif = { ...cmd.gif, playing: true };
          const item = bank.find((i) => d.gif.file === "/gifs/math/" + i.key + ".gif");
          d.sd_widgets = item ? (item.layers || [item.key]).map((k) => "math-" + k) : null;
        } else Object.assign(d, cmd);
        s.saved[s.draft] = d;
      }
      s.revision++;
      s.dirty = JSON.stringify(s.saved[s.draft] || template(s.draft)) !== JSON.stringify(s.live);
    }
    save(s);
  };
};
