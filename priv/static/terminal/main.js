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
  Q.initBoot(BOOT);

  const EVENTS = {
    moon: { title: "TO THE MOON", sub: "ORACLE-9 HAS AUTHORIZED UNLIMITED LEVERAGE", color: C.green, secs: 9, fx: "rise" },
    crash: { title: "MARKET CRASH", sub: "LIQUIDATION CASCADE · ¤4.2 QUADRILLION SOLD IN 0.3ns", color: C.red, secs: 9, fx: "fall", shake: 2.5 },
    margin: { title: "MARGIN CALL", sub: "DEPOSIT ¤4.2 QUADRILLION · COLLATERAL ON FILE: FIRSTBORN", color: C.red, secs: 7, hazard: true, shake: 1.2 },
    singularity: { title: "SINGULARITY", sub: "ORACLE-9 HAS ACHIEVED SENTIENCE · IT IS BUYING EVERYTHING", color: "#d9c4ff", secs: 9, fx: "rain" },
    kick: { title: "THE ASSET KICKED", sub: "ANALYSTS UPGRADE CROW-BLOOD TO ULTRA STRONG BUY", color: C.amber, secs: 6, fx: "pulse", small: true },
  };

  function trigger(name) {
    const ev = EVENTS[name];
    if (!ev) return;
    if (m.mode === name) return clearEvent();
    Q.setMode(name, ev.secs);
    Q.showBanner(ev.title, ev.sub, ev.color, { hazard: ev.hazard, small: ev.small, secs: Math.min(ev.secs, 4.5) });
    Q.startFx(ev.fx, ev.color, ev.secs);
    Q.shake(ev.shake);
  }
  function clearEvent() {
    if (m.mode !== "normal") Q.setMode("normal");
  }
  Q.on("mode", (mode) => {
    if (mode !== "normal") return;
    Q.hideBanner();
    Q.shake(0);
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
    const banner = Q.showBanner(e.name + " " + e.verdict,
      REKT_KICK[e.seq % 6] + " · " + side + " " + e.leverage + "× · −¤" + Q.fmt(e.lost_cents / 100) + " PISS COIN",
      C.red, { hazard: true, secs: 3.4 });
    banner.classList.add("rekt");
    Q.startFx("fall", C.red, 1.6);
    Q.shake(0.9);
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
    Q.showBanner(pct > 0 ? "PUMP" : "DUMP", Q.signed(pct * 100) + "% · CROW-BLOOD ¤" + Q.fmt(m.mark), pct > 0 ? C.green : C.red, { small: true, secs: 1.6 });
    Q.startFx(pct > 0 ? "rise" : "fall", pct > 0 ? C.green : C.red, 1.6);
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
      boot: Q.startBoot,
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
    if (Q.booting()) {
      e.preventDefault();
      Q.endBoot();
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
      b: Q.startBoot,
      B: Q.startBoot,
      "?": () => toggleHelp(),
      h: () => toggleHelp(),
    };
    if (actions[k]) {
      e.preventDefault();
      if (e.repeat) return;
      actions[k]();
    }
  });


  Q.initGlitch();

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
