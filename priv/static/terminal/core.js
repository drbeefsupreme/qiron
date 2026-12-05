"use strict";
(() => {
  const Q = (window.Q = {});

  Q.$ = (id) => document.getElementById(id);
  Q.rr = (a, b) => a + Math.random() * (b - a);
  Q.ri = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  Q.pick = (list) => list[(Math.random() * list.length) | 0];
  Q.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  Q.lerp = (a, b, t) => a + (b - a) * t;
  Q.gauss = () => {
    let u = 0;
    while (!u) u = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  };
  Q.fmt = (v, d = 2) =>
    v.toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  Q.signed = (v, d = 2) => (v >= 0 ? "+" : "−") + Q.fmt(Math.abs(v), d);
  Q.pad = (n, l = 2) => String(Math.floor(n)).padStart(l, "0");
  Q.C = {
    cyan: "#38e8ff",
    blue: "#3d8bff",
    green: "#2bff88",
    red: "#ff2a4f",
    blood: "#c3102d",
    amber: "#ffc23d",
    magenta: "#ff3ddc",
    violet: "#a67bff",
    text: "#d3e9ff",
    dim: "#6f8aa8",
    dim2: "#3a5069",
  };
  Q.rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  };
  Q.acc = () =>
    ({
      moon: Q.C.green,
      crash: Q.C.red,
      margin: Q.C.red,
      singularity: "#e6d6ff",
      kick: Q.C.amber,
    })[Q.m.mode] || Q.C.cyan;

  const handlers = {};
  Q.on = (name, fn) => (handlers[name] ||= []).push(fn);
  Q.emit = (name, data) => (handlers[name] || []).forEach((fn) => fn(data));

  const tasks = [];
  const seen = new Map();
  const sight = new IntersectionObserver((entries) => entries.forEach((e) => seen.set(e.target, e.isIntersecting)));
  Q.every = (fps, fn, el) => {
    if (el) sight.observe(el);
    tasks.push({ fn, gap: 1000 / fps - 3, last: 0, el });
  };
  let frameGap = 0;
  Q.time = performance.now() / 1000;
  Q.fps = 60;
  Q.frameMs = 0;
  Q.quality = 1;
  Q.targetFps = 60;
  setInterval(() => {
    if (document.hidden) return;
    if (Q.fps < Q.targetFps * 0.75) Q.quality = Math.max(0.4, Q.quality * 0.8);
    else if (Q.fps > Q.targetFps * 0.93) Q.quality = Math.min(1, Q.quality * 1.1);
  }, 2000);
  let lastFrame = performance.now(),
    fpsTime = 0,
    fpsFrames = 0;
  function frame() {
    const now = performance.now();
    if (now - lastFrame < frameGap) {
      requestAnimationFrame(frame);
      return;
    }
    const gap = (now - lastFrame) / 1000;
    const dt = Math.min(0.1, gap);
    lastFrame = now;
    Q.time = now / 1000;
    fpsTime += Math.min(1, gap);
    fpsFrames++;
    if (fpsTime > 0.5) {
      Q.fps = fpsFrames / fpsTime;
      fpsTime = fpsFrames = 0;
    }
    const t0 = performance.now();
    tick(dt);
    for (const task of tasks) {
      if (now - task.last < task.gap || (task.el && seen.get(task.el) === false)) continue;
      const step = task.last ? Math.min(0.1, (now - task.last) / 1000) : 1 / 60;
      task.last = now;
      try {
        task.fn(Q.time, step);
      } catch (e) {
        console.error(e);
      }
    }
    Q.frameMs += (performance.now() - t0 - Q.frameMs) * 0.05;
    requestAnimationFrame(frame);
  }
  Q.start = (fps = 0) => {
    frameGap = fps ? 1000 / fps - 2 : 0;
    Q.targetFps = fps || 60;
    requestAnimationFrame(frame);
  };

  Q.canvas = (id, opts = {}) => {
    const c = Q.$(id);
    const ctx = c.getContext("2d");
    const s = { c, ctx, w: 1, h: 1, dpr: 1 };
    const fit = () => {
      const r = c.parentElement.getBoundingClientRect();
      s.dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
      s.w = Math.max(1, r.width);
      s.h = Math.max(1, r.height);
      c.width = Math.round(s.w * s.dpr);
      c.height = Math.round(s.h * s.dpr);
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      if (opts.onResize) opts.onResize(s);
    };
    new ResizeObserver(fit).observe(c.parentElement);
    fit();
    return s;
  };

  const m = (Q.m = {
    mark: 100,
    open: 100,
    prev: 100,
    shown: 100,
    micro: 100,
    noise: 0,
    change: 0,
    up: 58,
    down: 41,
    longOi: 0,
    shortOi: 0,
    volBps: 50,
    candles: [],
    tickers: [],
    scene: null,
    held: false,
    live: false,
    synced: false,
    layers: [],
    mode: "normal",
    modeUntil: 0,
    modeVol: 1,
    vol: 1,
  });

  function simLayers() {
    return ["CROW BLOOD  " + m.mark.toFixed(2), "LONG  " + m.up + "    SHORT  " + m.down, "TOO LATE SHOW", "BLOOD", "PERP"];
  }

  function setMark(value) {
    const next = Math.round(Q.clamp(value, 1, 10000) * 100) / 100;
    if (next === m.mark) return;
    const pct = (next - m.mark) / m.mark;
    m.change = next - m.mark;
    m.prev = m.mark;
    m.mark = next;
    Q.emit("move", pct);
  }

  function setCrowd(up, down) {
    if (up === m.up && down === m.down) return;
    const delta = { du: up - m.up, dd: down - m.down };
    m.up = up;
    m.down = down;
    Q.emit("crowd", delta);
  }

  function applyStage(d) {
    if (typeof d.mark !== "number" || !Array.isArray(d.layers)) throw new Error("bad stage");
    m.longOi = Number(d.long_oi_cents ?? 0) / 100;
    m.shortOi = Number(d.short_oi_cents ?? 0) / 100;
    if (Number.isFinite(d.volatility_bps)) m.volBps = d.volatility_bps;
    m.candles = Array.isArray(d.candles) ? d.candles : [];
    m.tickers = Array.isArray(d.tickers) ? d.tickers : [];
    m.scene = d;
    if (!m.synced) {
      m.mark = m.prev = m.shown = m.micro = m.open = d.mark;
      m.up = d.up;
      m.down = d.down;
      m.synced = true;
      Q.emit("resync");
    } else {
      setMark(d.mark);
      setCrowd(d.up, d.down);
    }
    m.change = d.change;
    m.held = !!d.held;
    m.layers = d.layers.map((l) => String(l.text));
    Q.emit("scene", d);
  }

  function setLive(live) {
    if (live === m.live) return;
    m.live = live;
    if (!live) m.synced = false;
    Q.emit("link", live);
  }

  let pollTimer = 0;
  Q.pollMs = 1000;
  async function poll() {
    clearTimeout(pollTimer);
    let ok = false;
    try {
      const r = await fetch("/api/stage", {
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      if (r.ok && (r.headers.get("content-type") || "").includes("json")) {
        applyStage(await r.json());
        ok = true;
      }
    } catch {
      ok = false;
    }
    setLive(ok);
    pollTimer = setTimeout(poll, ok ? Q.pollMs : 5000);
  }
  Q.poll = poll;

  let simNext = 0;
  function simulate() {
    if (m.live || Q.time < simNext) return;
    simNext = Q.time + 2;
    const bias = { moon: 0.012, crash: -0.014, singularity: 0.02, kick: 0.006 }[m.mode] || 0;
    if (!m.held) setMark(m.mark * (1 + (Q.ri(0, 100) - 50) / 10000 + bias));
    const flip = Math.random();
    if (flip < 0.45) {
      const lean = m.mode === "crash" ? -1 : m.mode === "moon" ? 1 : Math.random() < 0.55 ? 1 : -1;
      const n = Q.ri(1, 3);
      if (lean > 0) setCrowd(m.up + n, Math.max(0, m.down - Q.ri(0, n)));
      else setCrowd(Math.max(0, m.up - Q.ri(0, n)), m.down + n);
    }
    if (m.up + m.down > 260) setCrowd(Math.round(m.up * 0.8), Math.round(m.down * 0.8));
    m.longOi = m.up * Q.rr(9000, 14000);
    m.shortOi = m.down * Q.rr(9000, 14000);
    m.layers = simLayers();
  }

  function tick(dt) {
    simulate();
    m.vol = m.modeVol * Math.max(0.5, m.volBps / 50);
    m.shown += (m.mark - m.shown) * Math.min(1, dt * 3.2);
    m.noise += -m.noise * dt * 1.6 + Q.gauss() * Math.sqrt(dt) * 0.0042 * m.vol;
    m.micro = m.shown * (1 + m.noise);
    if (m.mode !== "normal" && Q.time > m.modeUntil) Q.setMode("normal");
  }
  m.layers = simLayers();

  function simApply(cmd) {
    if ("nudge" in cmd) setMark(m.mark * (1 + cmd.nudge * 0.05));
    if ("mark" in cmd) setMark(cmd.mark);
    if ("hold" in cmd) m.held = cmd.hold;
    if ("volatility_bps" in cmd) m.volBps = cmd.volatility_bps;
    m.layers = simLayers();
  }

  Q.command = async (cmd, label) => {
    if (!m.live) {
      simApply(cmd);
      Q.toast(label + " · SIMULATED", "warn");
      Q.emit("command", { cmd, label, live: false });
      return true;
    }
    try {
      const r = await fetch("/api/operator", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Qiron": "1" },
        body: JSON.stringify(cmd),
      });
      if (r.status === 401) throw new Error("BOOTH LOCKED · SIGN IN AT /terminal");
      if (r.status === 503) throw new Error("BOOTH PASSWORD NOT SET ON SERVER");
      if (!r.ok) throw new Error("REJECTED · HTTP " + r.status);
      Q.toast(label + " · ACK 0.0003ms", "ok");
      Q.emit("command", { cmd, label, live: true });
      poll();
      return true;
    } catch (e) {
      Q.toast(e.message, "err");
      return false;
    }
  };

  const VOL = { moon: 3, crash: 4.5, margin: 3, singularity: 6, kick: 2 };
  Q.setMode = (mode, seconds = 0) => {
    m.mode = mode;
    m.modeUntil = performance.now() / 1000 + seconds;
    m.modeVol = VOL[mode] || 1;
    document.body.dataset.mode = mode;
    Q.emit("mode", mode);
  };

  let toastTimer = 0;
  Q.toast = (text, kind = "ok") => {
    const t = Q.$("toast");
    t.textContent = text;
    t.className = "toast show " + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = "toast " + kind), 2600);
  };

  Q.audience = () => {
    const oi = m.longOi + m.shortOi;
    if (oi > 0) return m.longOi / oi;
    const total = m.up + m.down;
    return total ? m.up / total : 0.5;
  };
  Q.abbr = (v) => {
    const a = Math.abs(v);
    const [d, u] = a >= 1e12 ? [1e12, "T"] : a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : a >= 1e3 ? [1e3, "K"] : [1, ""];
    return (v < 0 ? "−" : "") + (a / d).toFixed(u && a / d < 100 ? 1 : 0) + u;
  };
})();
