"use strict";
(() => {
  const { $, C } = Q;
  const m = Q.m;

  let booting = false,
    bootTimers = [],
    lines = [],
    width = 58;
  function startBoot() {
    booting = true;
    const boot = $("boot"),
      log = $("boot-log"),
      bar = $("boot-bar");
    document.body.classList.remove("powered");
    document.body.classList.add("booting");
    boot.hidden = false;
    boot.classList.remove("gone");
    log.textContent = "";
    bar.style.width = "0%";
    lines.forEach(([text, status], i) => {
      bootTimers.push(
        setTimeout(() => {
          const line = document.createElement("div");
          const dots = ".".repeat(Math.max(3, width - text.length));
          line.append(text + " " + (status ? dots + " " : ""));
          if (status) {
            const st = document.createElement("span");
            const s = status === "LINK" ? (m.live ? "LIVE" : "SIMULATION") : status;
            st.className = s === "OK" || s === "LIVE" || s === "Ω" ? "ok" : s === "DISABLED" || s === "NOT FOUND" ? "bad" : "warn";
            st.textContent = s;
            line.append(st);
          }
          log.append(line);
          bar.style.width = (((i + 1) / lines.length) * 100).toFixed(0) + "%";
        }, 160 + i * 230 + (i > 9 ? 200 : 0)),
      );
    });
    bootTimers.push(setTimeout(endBoot, 160 + lines.length * 230 + 900));
  }
  function endBoot() {
    if (!booting) return;
    booting = false;
    bootTimers.forEach(clearTimeout);
    bootTimers = [];
    const boot = $("boot");
    boot.classList.add("gone");
    setTimeout(() => (boot.hidden = true), 650);
    document.body.classList.remove("booting");
    document.querySelectorAll(".panel").forEach((p, i) => {
      p.style.animationDelay = (i * 55 + Math.random() * 120).toFixed(0) + "ms";
    });
    document.body.classList.add("powered");
    setTimeout(() => {
      if (!booting) document.body.classList.remove("powered");
    }, 2600);
  }

  Q.startBoot = startBoot;
  Q.endBoot = endBoot;
  Q.booting = () => booting;
  Q.initBoot = (bootLines, opts = {}) => {
    lines = bootLines;
    width = opts.width || 58;
    if (new URLSearchParams(location.search).get("boot") === "0") {
      $("boot").hidden = true;
      document.body.classList.remove("booting");
    } else startBoot();
  };

  const evBox = $("event");
  let banner = null,
    bannerTimer = 0,
    shakeTimer = 0;

  function showBanner(title, sub, color, { hazard = false, small = false, secs = 0 } = {}) {
    hideBanner();
    const el = document.createElement("div");
    el.className = "ev" + (small ? " small" : "");
    el.style.setProperty("--ev", color);
    if (hazard) el.append(Object.assign(document.createElement("div"), { className: "hazard" }));
    el.append(Object.assign(document.createElement("h2"), { textContent: title }));
    el.append(Object.assign(document.createElement("p"), { textContent: sub }));
    if (hazard) el.append(Object.assign(document.createElement("div"), { className: "hazard" }));
    evBox.append(el);
    banner = el;
    clearTimeout(bannerTimer);
    if (secs) bannerTimer = setTimeout(hideBanner, secs * 1000);
    return el;
  }
  function hideBanner() {
    if (!banner) return;
    const el = banner;
    banner = null;
    el.classList.add("out");
    setTimeout(() => el.remove(), 420);
  }

  Q.showBanner = showBanner;
  Q.hideBanner = hideBanner;
  Q.shake = (secs) => {
    clearTimeout(shakeTimer);
    document.body.classList.toggle("shake", !!secs);
    if (secs) shakeTimer = setTimeout(() => document.body.classList.remove("shake"), secs * 1000);
  };

  const fx = $("fx");
  const fctx = fx.getContext("2d");
  let fxKind = null,
    fxColor = C.green,
    fxUntil = 0,
    parts = [];
  function startFx(kind, color, secs) {
    if (!kind) return;
    fxKind = kind;
    fxColor = color;
    fxUntil = performance.now() / 1000 + (secs || 3);
    parts = [];
    document.body.classList.add("fx-on");
  }
  const GLYPHS = "01ΩΨΔ∞¤$▲▼ΣλζATCG";
  let fxDpr = 1.5;
  Q.every(60, (t, dt) => {
    if (!fxKind) return;
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio || 1, fxDpr);
    if (fx.width !== Math.round(w * dpr)) {
      fx.width = Math.round(w * dpr);
      fx.height = Math.round(h * dpr);
    }
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const live = Q.time < fxUntil;
    fctx.clearRect(0, 0, w, h);
    if (live) {
      const rate = { rain: 1.2, pulse: 0.15, fall: 2.2, rise: 5 }[fxKind];
      for (let i = 0; i < rate * 60 * dt; i++) {
        if (fxKind === "rise") parts.push({ x: Math.random() * w, y: h + 20, vx: Q.rr(-30, 30), vy: -Q.rr(500, 1300), len: Q.rr(40, 160), life: 1 });
        if (fxKind === "fall") parts.push({ x: Math.random() * w, y: -20, vx: Q.rr(-40, 40), vy: Q.rr(300, 900), g: Q.pick(["▼", "SELL", "−¤", "▼▼", "REKT"]), life: 1, size: Q.rr(12, 30) });
        if (fxKind === "rain")
          parts.push({ x: Math.floor(Math.random() * (w / 20)) * 20 + 4, y: -20, vy: Q.rr(220, 600), len: Q.ri(8, 22), chars: Array.from({ length: 24 }, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]), life: 1 });
        if (fxKind === "pulse") parts.push({ r: 0, life: 1 });
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (fxKind === "pulse") {
        p.r += dt * Math.max(w, h) * 0.5;
        p.life -= dt * 0.5;
      } else {
        p.x += (p.vx || 0) * dt;
        p.y += p.vy * dt;
      }
      const limit = fxKind === "rain" ? h + p.len * 18 : h + 60;
      if (p.y < -200 || p.y > limit || p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      if (fxKind === "rise") {
        const g = fctx.createLinearGradient(p.x, p.y, p.x, p.y + p.len);
        g.addColorStop(0, "#fff");
        g.addColorStop(0.2, fxColor);
        g.addColorStop(1, "rgba(0,0,0,0)");
        fctx.strokeStyle = g;
        fctx.lineWidth = 2;
        fctx.beginPath();
        fctx.moveTo(p.x, p.y);
        fctx.lineTo(p.x - p.vx * 0.05, p.y + p.len);
        fctx.stroke();
      } else if (fxKind === "fall") {
        fctx.font = `900 ${p.size}px Orbitron, monospace`;
        fctx.fillStyle = fxColor;
        fctx.globalAlpha = 0.6;
        fctx.fillText(p.g, p.x, p.y);
        fctx.globalAlpha = 1;
      } else if (fxKind === "rain") {
        fctx.font = "700 16px 'JetBrains Mono', monospace";
        if (Math.random() < 0.2) p.chars[(Math.random() * p.chars.length) | 0] = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        for (let k = 0; k < p.len; k++) {
          fctx.globalAlpha = k === 0 ? 1 : 0.75 * (1 - k / p.len);
          fctx.fillStyle = k === 0 ? "#fff" : fxColor;
          fctx.fillText(p.chars[k % p.chars.length], p.x, p.y - k * 18);
        }
        fctx.globalAlpha = 1;
      } else if (fxKind === "pulse") {
        fctx.strokeStyle = Q.rgba(fxColor, Math.max(0, p.life) * 0.6);
        fctx.lineWidth = 6;
        fctx.beginPath();
        fctx.arc(w / 2, h / 2, p.r, 0, Math.PI * 2);
        fctx.stroke();
      }
    }
    if (!live && !parts.length) {
      fxKind = null;
      fctx.clearRect(0, 0, w, h);
      document.body.classList.remove("fx-on");
    }
  });
  Q.startFx = startFx;
  Q.fxDpr = (v) => (fxDpr = v);

  const glitch = () => {
    if (!booting) {
      const p = Q.pick([...document.querySelectorAll(glitchable)]);
      p.classList.remove("glitch");
      void p.offsetWidth;
      p.classList.add("glitch");
      setTimeout(() => p.classList.remove("glitch"), 320);
    }
    setTimeout(glitch, m.mode === "normal" ? Q.rr(2500, 6000) : Q.rr(150, 600));
  };
  let glitchable = ".panel";
  Q.initGlitch = (selector = ".panel") => {
    glitchable = selector;
    setTimeout(glitch, 4000);
  };
})();
