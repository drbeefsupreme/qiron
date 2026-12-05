"use strict";
(() => {
  const { $, C } = Q;
  const m = Q.m;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lean = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2;

  Q.pollMs = 2500;
  Q.fxDpr(1);
  try {
    Q.initTorus(
      lean
        ? { strands: 180, fibres: 90, sparks: 900, dots: 500, maxDpr: 1.25, fps: 30, adaptive: true, gain: 2 }
        : { strands: 300, fibres: 150, sparks: 1600, dots: 700, maxDpr: 1.5, fps: 30, adaptive: true, gain: 1.7 },
    );
  } catch (e) {
    console.error("initTorus", e);
  }
  for (const init of ["initSeats", "initEcg", "initReadouts", "initTapes", "initTrades", "initLog", "initVitals"]) {
    try {
      Q[init]();
    } catch (e) {
      console.error(init, e);
    }
  }
  Q.start(calm ? 2 : 30);
  Q.poll();

  Q.initBoot(
    [
      ["QYRON BIOS v2050 · POCKET", ""],
      ["NEURAL LACE · SEAT LINK", "OK"],
      ["PLACENTAL TELEMETRY", "OK"],
      ["ETHICS SUBSYSTEM", "DISABLED"],
      ["RISK MANAGEMENT", "NOT FOUND"],
      ["QYRON MARKET", "LINK"],
    ],
    { width: 27 },
  );
  if (calm) Q.endBoot();
  const skip = () => {
    if (Q.booting()) Q.endBoot();
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, skip, { passive: true });
  if (!calm) Q.initGlitch(".panel.deco");

  Q.on("move", (pct) => {
    if (Math.abs(pct) < 0.02 || m.mode !== "normal") return;
    Q.showBanner(pct > 0 ? "PUMP" : "DUMP", Q.signed(pct * 100) + "% · BABY BLOOD ¤" + Q.fmt(m.mark), pct > 0 ? C.green : C.red, { small: true, secs: 1.6 });
    if (!calm) Q.startFx(pct > 0 ? "rise" : "fall", pct > 0 ? C.green : C.red, 1.6);
  });

  const card = $("pos-card");
  let mood = "normal";
  const sync = () => {
    if (card.classList.contains("boom") && !card.dataset.flashed) {
      card.dataset.flashed = "1";
      Q.showBanner("LIQUIDATED", "POSITION SEIZED BY THE BLOOD BANK", C.red, { hazard: true, secs: 2.6 });
      if (!calm) {
        Q.startFx("fall", C.red, 2);
        Q.shake(0.9);
      }
    } else if (!card.classList.contains("boom")) delete card.dataset.flashed;
    const danger = card.dataset.state === "long" || card.dataset.state === "short" ? card.dataset.danger : "";
    const next = card.dataset.state === "dead" ? "crash" : danger === "rekt" ? "margin" : danger === "danger" ? "crash" : "normal";
    if (next !== mood) {
      mood = next;
      Q.setMode(next, next === "normal" ? 0 : 1e6);
    }
  };
  new MutationObserver(sync).observe(card, { attributes: true, attributeFilter: ["class", "data-state", "data-danger"] });

  const toast = $("rekt-toast");
  new MutationObserver(() => {
    if (!toast.hidden && !calm) Q.shake(0.5);
  }).observe(toast, { attributes: true, attributeFilter: ["hidden"] });
})();
