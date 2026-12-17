"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const moduleUrl = new URL("gifenc.esm.js", document.currentScript.src);

  // Keep exact LED colours whenever the frame already fits in a GIF palette.
  function indexed(rgba, codec) {
    const palette = [],
      lookup = new Map(),
      indices = new Uint8Array(128 * 96);
    for (let i = 0; i < indices.length; i++) {
      const j = 4 * i;
      const color = (rgba[j] << 16) | (rgba[j + 1] << 8) | rgba[j + 2];
      if (!lookup.has(color)) {
        if (palette.length === 256) {
          const reduced = codec.quantize(rgba, 256);
          return { palette: reduced, indices: codec.applyPalette(rgba, reduced) };
        }
        lookup.set(color, palette.length);
        palette.push([rgba[j], rgba[j + 1], rgba[j + 2]]);
      }
      indices[i] = lookup.get(color);
    }
    return { palette, indices };
  }

  async function encode(scene, duration, progress) {
    if (scene.widgets.includes("sd") && !scene.sd_widgets)
      throw Error("The browser cannot read custom files on the card. Remove that layer to export.");
    const canvas = document.createElement("canvas");
    const engine = window.QyronCanvas(canvas, { manual: true, instantFx: true });
    engine.update({ ...scene, brightness: 255 });
    const [media, codec] = await Promise.all([engine.prepare(), import(moduleUrl.href)]);
    const writer = codec.GIFEncoder();
    const artOnly = scene.widgets.every((id) => id.startsWith("math-") || id === "sd");
    const still = artOnly && media.every((m) => m.frames === 1) && !scene.melt && !scene.hue;
    const cycles = media.filter((m) => m.frames > 1).map((m) => m.duration);
    const length = duration || Math.max(0, ...cycles) || 10000;
    const fast = media.some((m) => m.interval <= 40);
    const interval = still ? length : fast ? 40 : length === 6400 ? 80 : 100;
    for (let ms = 0; ms < length; ms += interval) {
      const { indices, palette } = indexed(engine.frameAt(ms), codec);
      writer.writeFrame(indices, 128, 96, { palette, delay: Math.min(interval, length - ms), dispose: 1 });
      if ((ms / interval) % 8 === 0) {
        progress(Math.round((100 * ms) / length));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    writer.finish();
    engine.destroy();
    return new Blob([writer.bytesView()], { type: "image/gif" });
  }

  window.QyronExport = (scene, key) => {
    const dialog = $("export"),
      button = $("renderGif");
    $("filename").value = key + "-take.gif";
    $("exportError").textContent = "";
    dialog.showModal();
    $("gifForm").onsubmit = async (e) => {
      e.preventDefault();
      const filename = $("filename")
        .value.trim()
        .replace(/\.gif$/i, "");
      if (!filename || /^[.~_]|[/\\]/.test(filename)) {
        $("exportError").textContent = "Choose a filename without a folder or leading punctuation.";
        return;
      }
      button.disabled = true;
      try {
        const blob = await encode(
          scene,
          Number($("duration").value),
          (n) => (button.textContent = "Rendering " + n + "%"),
        );
        const download = document.createElement("a");
        download.href = URL.createObjectURL(blob);
        download.download = filename + ".gif";
        download.click();
        setTimeout(() => URL.revokeObjectURL(download.href), 30000);
        dialog.close();
      } catch (err) {
        $("exportError").textContent = err.message;
      } finally {
        button.disabled = false;
        button.textContent = "Download GIF";
      }
    };
  };
})();
