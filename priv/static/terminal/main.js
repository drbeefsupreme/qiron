"use strict";
(() => {
  const { $, C } = Q;
  const m = Q.m;

  for (const init of [
    "initTorus",
    "initShaders",
    "initEquity",
    "initChart",
    "initSeats",
    "initGauges",
    "initEcg",
    "initSurface",
    "initHelix",
    "initMulti",
    "initLed",
    "initReadouts",
    "initTapes",
    "initBook",
    "initTrades",
    "initLog",
    "initGreeks",
    "initVitals",
    "initSequence",
    "initMultiStats",
    "initSplashStats",
  ]) {
    try {
      Q[init]();
    } catch (e) {
      console.error(init, e);
    }
  }
  Q.start();
  Q.poll();

  const BOOT = [
    ["QYRON BIOS v2050.12.31 · (c) CROWNET HEMOFINANCIAL", ""],
    ["POWER-ON SELF TEST", "OK"],
    ["QUANTUM CORES · 4,096 / 4,096 ENTANGLED", "OK"],
    ["CRYOGENIC LOOP · 0.002 K", "OK"],
    ["ARC REACTOR · 1.21 GW", "OK"],
    ["NEURAL LACE HANDSHAKE · DR. BEEF SUPREME", "OK"],
    ["MOUNTING PLACENTAL TELEMETRY · 14.2 PB", "OK"],
    ["CALIBRATING PRENATAL ORACLE", "OK"],
    ["SYNCHRONISING 10^500 PARALLEL UNIVERSES", "OK"],
    ["LOADING FUTURE PRICE DATA · LICENSED FROM 2051", "OK"],
    ["ETHICS SUBSYSTEM", "DISABLED"],
    ["RISK MANAGEMENT", "NOT FOUND"],
    ["LINKING QYRON PHYSICAL MATRIX", "LINK"],
    ["ENGAGING OMNITERMINAL", "Ω"],
  ];
  let booting = false,
    bootTimers = [];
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
    BOOT.forEach(([text, status], i) => {
      bootTimers.push(
        setTimeout(() => {
          const line = document.createElement("div");
          const dots = ".".repeat(Math.max(3, 58 - text.length));
          line.append(text + " " + (status ? dots + " " : ""));
          if (status) {
            const st = document.createElement("span");
            const s = status === "LINK" ? (m.live ? "LIVE" : "SIMULATION") : status;
            st.className = s === "OK" || s === "LIVE" || s === "Ω" ? "ok" : s === "DISABLED" || s === "NOT FOUND" ? "bad" : "warn";
            st.textContent = s;
            line.append(st);
          }
          log.append(line);
          bar.style.width = (((i + 1) / BOOT.length) * 100).toFixed(0) + "%";
        }, 160 + i * 230 + (i > 9 ? 200 : 0)),
      );
    });
    bootTimers.push(setTimeout(endBoot, 160 + BOOT.length * 230 + 900));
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
  if (new URLSearchParams(location.search).get("boot") === "0") {
    $("boot").hidden = true;
    document.body.classList.remove("booting");
  } else startBoot();

  const EVENTS = {
    moon: { title: "TO THE MOON", sub: "ORACLE-9 HAS AUTHORIZED UNLIMITED LEVERAGE", color: C.green, secs: 9, fx: "rise" },
    crash: { title: "MARKET CRASH", sub: "LIQUIDATION CASCADE · ¤4.2 QUADRILLION SOLD IN 0.3ns", color: C.red, secs: 9, fx: "fall", shake: 2.5 },
    margin: { title: "MARGIN CALL", sub: "DEPOSIT ¤4.2 QUADRILLION · COLLATERAL ON FILE: FIRSTBORN", color: C.red, secs: 7, hazard: true, shake: 1.2 },
    singularity: { title: "SINGULARITY", sub: "ORACLE-9 HAS ACHIEVED SENTIENCE · IT IS BUYING EVERYTHING", color: "#d9c4ff", secs: 9, fx: "rain" },
    kick: { title: "THE ASSET KICKED", sub: "ANALYSTS UPGRADE CROW-BLOOD TO ULTRA STRONG BUY", color: C.amber, secs: 6, fx: "pulse", small: true },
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
  }
  function hideBanner() {
    if (!banner) return;
    const el = banner;
    banner = null;
    el.classList.add("out");
    setTimeout(() => el.remove(), 420);
  }

  function trigger(name) {
    const ev = EVENTS[name];
    if (!ev) return;
    if (m.mode === name) return clearEvent();
    Q.setMode(name, ev.secs);
    showBanner(ev.title, ev.sub, ev.color, { hazard: ev.hazard, small: ev.small, secs: Math.min(ev.secs, 4.5) });
    startFx(ev.fx, ev.color);
    clearTimeout(shakeTimer);
    document.body.classList.toggle("shake", !!ev.shake);
    if (ev.shake) shakeTimer = setTimeout(() => document.body.classList.remove("shake"), ev.shake * 1000);
  }
  function clearEvent() {
    if (m.mode !== "normal") Q.setMode("normal");
  }
  Q.on("mode", (mode) => {
    if (mode !== "normal") return;
    hideBanner();
    document.body.classList.remove("shake");
  });
  const REKT_KICK = ["MARGIN CALL", "F IN THE CHAT", "RIP BOZO", "BLOOD BANK", "CODE RED", "NGMI"];
  const rektQueue = [];
  let rektSeen = null,
    rektBusy = false,
    marketEpoch = null;
  function nextRekt() {
    if (rektBusy || !rektQueue.length) return;
    const e = rektQueue.shift();
    rektBusy = true;
    const side = e.side === "up" ? "LONG" : "SHORT";
    showBanner(e.name + " " + e.verdict,
      REKT_KICK[e.seq % 6] + " · " + side + " " + e.leverage + "× · −¤" + Q.fmt(e.lost_cents / 100) + " PISS COIN",
      C.red, { hazard: true, secs: 3.4 });
    banner.classList.add("rekt");
    startFx("fall", C.red, 1.6);
    clearTimeout(shakeTimer);
    document.body.classList.add("shake");
    shakeTimer = setTimeout(() => document.body.classList.remove("shake"), 900);
    setTimeout(() => {
      rektBusy = false;
      nextRekt();
    }, 3700);
  }
  function renderLeaders(d) {
    $("t-join").textContent = d.join_url || "chyron.local:4000";
    const rows = (d.leaderboard || []).map((row, i) => {
      const li = document.createElement("li");
      const who = Object.assign(document.createElement("span"), { textContent: i + 1 + " " + row.name });
      const bal = Object.assign(document.createElement("b"), { textContent: "¤" + Q.abbr(row.balance_cents / 100) });
      li.append(who, bal);
      return li;
    });
    if (!rows.length) rows.push(Object.assign(document.createElement("li"), { className: "empty", textContent: "NO NAMED TRADERS YET" }));
    const box = $("t-leaders");
    const signature = rows.map((row) => row.textContent).join("|");
    if (box.dataset.signature !== signature) {
      box.dataset.signature = signature;
      box.replaceChildren(...rows);
    }
  }
  Q.on("scene", (d) => {
    renderLeaders(d);
    if (marketEpoch !== null && d.market_epoch !== marketEpoch) rektQueue.length = 0;
    marketEpoch = d.market_epoch;
    const events = d.liquidations || [];
    const newest = events.reduce((max, e) => Math.max(max, e.seq), 0);
    if (rektSeen !== null) {
      for (const e of [...events].reverse()) {
        if (e.seq <= rektSeen) continue;
        rektQueue.push(e);
        const side = e.side === "up" ? "LONG" : "SHORT";
        if (Q.trade) Q.trade("sell rekt", "LIQUIDATED", e.name, side + " " + e.leverage + "× · −¤" + Q.fmt(e.lost_cents / 100), e.name + " " + e.verdict + " · position seized by the blood bank", "REKT");
        if (Q.log) Q.log("rekt", e.name + " " + e.verdict.toLowerCase() + " · " + side.toLowerCase() + " " + e.leverage + "× · −¤" + Q.fmt(e.lost_cents / 100));
      }
      while (rektQueue.length > 6) rektQueue.shift();
    }
    rektSeen = Math.max(rektSeen ?? 0, newest);
    nextRekt();
  });

  Q.on("move", (pct) => {
    if (Math.abs(pct) < 0.02 || m.mode !== "normal" || rektBusy) return;
    showBanner(pct > 0 ? "PUMP" : "DUMP", Q.signed(pct * 100) + "% · CROW-BLOOD ¤" + Q.fmt(m.mark), pct > 0 ? C.green : C.red, { small: true, secs: 1.6 });
    startFx(pct > 0 ? "rise" : "fall", pct > 0 ? C.green : C.red, 1.6);
  });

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
    fxUntil = performance.now() / 1000 + (secs || (EVENTS[m.mode] || {}).secs || 3);
    parts = [];
    document.body.classList.add("fx-on");
  }
  const GLYPHS = "01ΩΨΔ∞¤$▲▼ΣλζATCG";
  Q.every(60, (t, dt) => {
    if (!fxKind) return;
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio || 1, 1.5);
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

  const nudge = (dir) => Q.command({ nudge: dir }, dir > 0 ? "MARK +5% · ORDER ROUTED" : "MARK −5% · ORDER ROUTED");
  const hold = (h) => Q.command({ hold: h }, h ? "DRIFT HELD · TIME FROZEN" : "DRIFT RESUMED · TIME FLOWS");
  const volatility = (bps) => {
    const next = Math.round(Q.clamp(bps, 0, 500));
    return Q.command({ volatility_bps: next }, "VOLATILITY ±" + (next / 100).toFixed(2) + "% / 2s");
  };
  const press = (id, fn) => {
    const b = $(id);
    b.addEventListener("click", async () => {
      b.classList.add("hit");
      setTimeout(() => b.classList.remove("hit"), 160);
      b.disabled = true;
      try {
        await fn();
      } finally {
        b.disabled = false;
        b.blur();
      }
    });
  };
  press("d-dump", () => nudge(-1));
  press("d-pump", () => nudge(1));
  press("d-hold", () => hold(!m.held));
  press("d-vol-down", () => volatility(m.volBps - 25));
  press("d-vol-up", () => volatility(m.volBps + 25));

  const help = $("help");
  const toggleHelp = (show = help.hidden) => (help.hidden = !show);
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const input = $("cmd-input");
  const field = input.parentElement;
  const sync = () => field.classList.toggle("active", document.activeElement === input || input.value !== "");
  input.addEventListener("focus", sync);
  input.addEventListener("blur", sync);
  input.addEventListener("input", sync);

  function run(line) {
    const text = line.trim();
    if (!text) return;
    const [word, ...rest] = text.split(/\s+/);
    const cmd = word.toLowerCase();
    const num = Number(cmd === "mark" ? rest[0] : word);
    if ((cmd === "mark" || /^[\d.]+$/.test(word)) && Number.isFinite(num)) {
      if (num < 1 || num > 10000) return Q.toast("MARK MUST BE 1 – 10,000", "err");
      return Q.command({ mark: num }, "MARK SET ¤" + Q.fmt(num));
    }
    if (cmd === "vol") {
      const pct = Number(rest[0]);
      if (!(pct >= 0 && pct <= 5)) return Q.toast("VOL MUST BE 0 – 5 (%)", "err");
      return volatility(pct * 100);
    }
    const simple = {
      up: () => nudge(1),
      raise: () => nudge(1),
      pump: () => nudge(1),
      down: () => nudge(-1),
      lower: () => nudge(-1),
      dump: () => nudge(-1),
      hold: () => hold(true),
      freeze: () => hold(true),
      go: () => hold(false),
      resume: () => hold(false),
      moon: () => trigger("moon"),
      crash: () => trigger("crash"),
      margin: () => trigger("margin"),
      singularity: () => trigger("singularity"),
      ai: () => trigger("singularity"),
      kick: () => trigger("kick"),
      calm: clearEvent,
      help: () => toggleHelp(true),
      boot: startBoot,
    };
    if (simple[cmd]) return simple[cmd]();
    Q.toast("UNKNOWN GLYPH · " + cmd.toUpperCase() + " · ORACLE-9 IS JUDGING YOU", "warn");
    Q.log("risk", "operator typed '" + text.slice(0, 40) + "' · ignored");
  }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      run(input.value);
      input.value = "";
      input.blur();
    } else if (e.key === "Escape") {
      input.value = "";
      input.blur();
    }
    e.stopPropagation();
  });

  const GHOST = [
    "execute --leverage=∞ --conviction=absolute",
    "hedge --against=heat-death-of-universe",
    "buy --everything --twice",
    "short gravity",
    "sudo make me richer",
    "rewind --market 00:03:12 && sell",
    "ask oracle-9 'is the child bullish?'",
    "route --via=mars --latency=-0.0001ms",
    "deploy capital --into=next-tuesday",
    "simulate 10^500 universes && pick best",
    "disable --risk --forever",
  ];
  const ghost = $("cmd-ghost");
  let gText = "",
    gIdx = 0,
    gPhase = 0,
    gWait = 0;
  Q.every(22, (t, dt) => {
    if (gWait > 0) return void (gWait -= dt);
    if (gPhase === 0) {
      gText = Q.pick(GHOST);
      gIdx = 0;
      gPhase = 1;
    } else if (gPhase === 1) {
      gIdx++;
      if (gIdx >= gText.length) (gPhase = 2), (gWait = 2.2);
    } else {
      gIdx -= 3;
      if (gIdx <= 0) (gPhase = 0), (gWait = 0.6);
    }
    ghost.textContent = gText.slice(0, Math.max(0, gIdx));
  });

  document.addEventListener("keydown", (e) => {
    if (booting) {
      e.preventDefault();
      endBoot();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!help.hidden && (e.key === "Escape" || e.key === "?")) {
      toggleHelp(false);
      return;
    }
    const k = e.key;
    const actions = {
      ArrowUp: () => nudge(1),
      ArrowDown: () => nudge(-1),
      " ": () => hold(!m.held),
      "[": () => volatility(m.volBps - 25),
      "]": () => volatility(m.volBps + 25),
      "/": () => input.focus(),
      Enter: () => input.focus(),
      1: () => trigger("moon"),
      2: () => trigger("crash"),
      3: () => trigger("margin"),
      4: () => trigger("singularity"),
      5: () => trigger("kick"),
      0: clearEvent,
      Escape: clearEvent,
      f: fullscreen,
      F: fullscreen,
      b: startBoot,
      B: startBoot,
      "?": () => toggleHelp(),
      h: () => toggleHelp(),
    };
    if (actions[k]) {
      e.preventDefault();
      if (e.repeat) return;
      actions[k]();
    }
  });

  const panels = [...document.querySelectorAll(".panel")];
  const glitch = () => {
    if (!booting) {
      const p = Q.pick(panels);
      p.classList.remove("glitch");
      void p.offsetWidth;
      p.classList.add("glitch");
      setTimeout(() => p.classList.remove("glitch"), 320);
    }
    setTimeout(glitch, m.mode === "normal" ? Q.rr(2500, 6000) : Q.rr(150, 600));
  };
  setTimeout(glitch, 4000);

  let idleTimer = 0;
  const wake = () => {
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => document.body.classList.add("idle"), 2500);
  };
  addEventListener("mousemove", wake);
  wake();
  let lock = null;
  const keepAwake = async () => {
    try {
      if (navigator.wakeLock && !lock && document.visibilityState === "visible") {
        lock = await navigator.wakeLock.request("screen");
        lock.addEventListener("release", () => (lock = null));
      }
    } catch {
      lock = null;
    }
  };
  document.addEventListener("visibilitychange", keepAwake);
  keepAwake();
})();
