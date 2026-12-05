"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const button = $("reset-trading"), holdMs = 2000, idle = "Hold 2 s to reset trading";
  let started = null, source = null, frame = 0, sending = false;

  const label = text => { $("reset-label").textContent = text; };
  const paint = progress => button.style.setProperty("--hold", String(progress));

  function cancel() {
    if (started === null) return;
    started = null;
    source = null;
    cancelAnimationFrame(frame);
    paint(0);
    label(idle);
  }

  function begin(kind) {
    if (sending || started !== null || button.disabled) return;
    started = performance.now();
    source = kind;
    const step = now => {
      if (started === null) return;
      const progress = Math.min(1, (now - started) / holdMs);
      paint(progress);
      if (progress < 1) {
        label("Keep holding… " + ((holdMs - (now - started)) / 1000).toFixed(1) + " s");
        frame = requestAnimationFrame(step);
      } else {
        fire();
      }
    };
    frame = requestAnimationFrame(step);
  }

  async function fire() {
    started = null;
    source = null;
    sending = true;
    button.disabled = true;
    label("Resetting…");
    const forget = $("reset-forget-names").checked;
    $("reset-status").textContent = "";
    try {
      const result = await api("operator", {reset_trading: {confirm: "RESET", forget_names: forget}});
      $("reset-status").textContent = "Trading reset · " + result.seats + " seats back to 50,000 PISS COIN" +
        (forget ? " · names forgotten" : "") + ". Backup saved as " + result.backup + " in " + result.folder + ".";
      $("reset-forget-names").checked = false;
    } catch (error) {
      $("reset-status").textContent = "Reset failed: " + error.message;
    } finally {
      sending = false;
      button.disabled = false;
      paint(0);
      label(idle);
      refresh();
    }
  }

  button.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    begin("pointer");
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(type, () => { if (source === "pointer") cancel(); });
  button.addEventListener("keydown", event => {
    if (event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) begin("key");
  });
  button.addEventListener("keyup", event => { if (event.key === " " && source === "key") cancel(); });
  button.addEventListener("blur", () => { if (source === "key") cancel(); });
  button.addEventListener("click", event => event.preventDefault());
  button.addEventListener("contextmenu", event => event.preventDefault());
})();
