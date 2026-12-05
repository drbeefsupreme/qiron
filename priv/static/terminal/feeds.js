"use strict";
(() => {
  const { $, fmt, pick, rr, ri } = Q;
  const m = Q.m;

  const set = (id, text) => {
    const e = $(id);
    if (e && e.textContent !== text) e.textContent = text;
  };
  const clock = () => {
    const d = new Date();
    return Q.pad(d.getUTCHours()) + ":" + Q.pad(d.getUTCMinutes()) + ":" + Q.pad(d.getUTCSeconds());
  };

  Q.initReadouts = () => {
    const birth = Date.now() + (61 * 86400 + 4 * 3600 + 12 * 60 + 33) * 1000;
    const pnlStart = 335526604117.6;
    let pnl = pnlStart,
      rate = 1.2e6;
    Q.every(20, (t, dt) => {
      set("h-mark", fmt(m.mark));
      $("h-mark")?.parentElement.classList.toggle("down", m.mark < m.open);
      set("h-ratio", (Q.audience() * 100).toFixed(2) + "%");
      set("h-fair", Math.round(30 + Q.audience() * 30 + Math.sin(t * 0.7) * 2) + "¢");
      set("h-conf", (99.99 + Math.random() * 0.0099).toFixed(4) + "%");
      const left = Math.max(0, birth - Date.now()) / 1000;
      set("h-expiry", "T−" + Math.floor(left / 86400) + "d " + Q.pad((left % 86400) / 3600) + ":" + Q.pad((left % 3600) / 60) + ":" + Q.pad(left % 60));
      set("h-clock", clock());
      const d = new Date();
      set("h-date", "2050-" + Q.pad(d.getUTCMonth() + 1) + "-" + Q.pad(d.getUTCDate()));

      const whole = fmt(m.mark);
      set("t-mark", whole);
      const micro = Math.abs(m.micro - Math.floor(m.micro * 100) / 100) * 1e6;
      set("t-micro", String(Math.floor(micro)).padStart(4, "0").slice(0, 4));
      const sess = m.mark - m.open;
      set("t-chg", (sess >= 0 ? "▲ " : "▼ ") + Q.signed(sess) + " (" + Q.signed((sess / m.open) * 100) + "%) SESSION");
      $("t-chg")?.classList.toggle("down", sess < 0);
      document.body.classList.toggle("is-held", m.held);
      set("t-spin", (Q.torusSpin || 0).toFixed(1) + "°");
      set("t-psi", (0.5 + Math.sin(t * 1.3) * 0.4 + Math.random() * 0.01).toFixed(3));
      set("t-curv", (2.7 + (Q.torusPulse || 0) * 3 + Math.random() * 0.05).toFixed(2));
      set("t-ent", (40 + m.vol * 12 + Math.random() * 4).toFixed(2));

      const target = { moon: 9e8, crash: -4e8, margin: -9e8, singularity: 5e9, kick: 3e8 }[m.mode] ?? 1.2e6 + Math.sin(t * 0.4) * 4e5;
      rate += (target - rate) * Math.min(1, dt * 1.5);
      pnl += rate * dt;
      set("w-pnl", (pnl >= 0 ? "+¤" : "−¤") + fmt(Math.abs(pnl)));
      $("w-pnl")?.classList.toggle("red", pnl < pnlStart * 0.999);
      const ar = Math.abs(rate);
      set("w-rate", (rate < 0 ? "−" : "") + "¤" + (ar > 1e9 ? (ar / 1e9).toFixed(2) + "B" : ar > 1e6 ? (ar / 1e6).toFixed(2) + "M" : fmt(ar, 0)) + "/s");
      set("w-tr", (72 + Math.random() * 8 * m.vol).toFixed(1));
      set("w-win", m.mode === "crash" ? "0.03%" : (99.95 + Math.random() * 0.04).toFixed(2) + "%");
      set("w-hold", m.mode === "singularity" ? "−2ns" : ri(2, 4) + "ns");
      set("w-lev", m.mode === "margin" ? "10¹⁸×" : "10⁹×");
      set("w-side", (36 + Math.sin(t * 0.3) * 3).toFixed(2) + "%");

      set("s-up", Q.abbr(m.longOi));
      set("s-down", Q.abbr(m.shortOi));
      set("s-up-n", "▲ LONG OI · " + m.up + " POS");
      set("s-down-n", "▼ SHORT OI · " + m.down + " POS");
      set("d-vol", "±" + (m.volBps / 100).toFixed(2) + "%");
      set("d-hold", m.held ? "RESUME" : "HOLD");
      const bar = $("s-bar");
      if (bar) bar.style.width = (Q.audience() * 100).toFixed(1) + "%";

      const sig = $("t-signal");
      const f = Q.audience();
      let label = f > 0.62 ? "ULTRA BUY" : f > 0.5 ? "STRONG BUY" : f > 0.38 ? "HEDGE" : "SELL";
      let cls = f >= 0.38 ? "signal" : "signal sell";
      if (m.mode === "moon") label = "BUY EVERYTHING";
      if (m.mode === "crash") (label = "SELL YOUR HOUSE"), (cls = "signal sell");
      if (m.mode === "margin") (label = "PANIC"), (cls = "signal sell");
      if (m.mode === "singularity") (label = "OBEY"), (cls = "signal weird");
      if (m.mode === "kick") label = "KICK = BUY";
      set("t-signal", label);
      if (sig && sig.className !== cls) sig.className = cls;

      set("sys-fps", Q.fps.toFixed(0));
    });

    Q.on("link", (live) => {
      const l = $("sys-link");
      if (!l) return;
      l.textContent = live ? "● QYRON LIVE" : "● SIMULATION";
      l.className = live ? "up" : "am";
      const c = $("led-chip");
      if (!c) return;
      c.textContent = live ? "SYNCED" : "SIM";
      c.className = live ? "chip c-green live" : "chip c-amber";
    });
  };

  const JOKES = [
    ["PLACENTA-PERP", 4201.33],
    ["AMNIO/ETH", 0.0412],
    ["STEM-CELL SWAP", 88.2],
    ["UMBILICAL 30Y", 97.125],
    ["MARS-H2O", 1204.5],
    ["VAMPIRE ETF", 666.66],
    ["SOUL-BACKED SEC", 12.04],
    ["TIME (ACTUAL)", 3600],
    ["DREAM FUTURES", 0.07],
  ];
  const EXCHANGE = [
    ["PISSCOIN", "#FFD84A", 1250],
    ["PRICECOIN", "#54CFFF", 2400],
    ["BONER", "#FF77B7", 6900],
    ["FARTCOIN", "#A9EC5C", 420],
    ["ROGUE", "#C18EFF", 8700],
    ["CROW", "#FF9259", 3300],
  ];
  const HEADLINES = [
    "Dr. Crow's unborn child reportedly kicking — analysts upgrade CROW-BLOOD to ULTRA STRONG BUY",
    "Moon Federal Reserve holds rates at −400bps, cites 'vibes'",
    "SEC-9 artificial regulator approves first leveraged prenatal ETF, then approves itself",
    "Martian pension fund goes all-in on blood futures after dust storm",
    "Too Late Show audience sentiment reaches levels previously thought theoretical",
    "Quantum hedge fund collapses into superposition of bankrupt and extremely rich",
    "Doctor Beef Supreme denies insider trading: 'I am simply always right'",
    "Time-travel arbitrage desk reports record profits for Q3 2051",
    "Placental telemetry feed now 14 petabytes per second, mostly hiccups",
    "Oracle-9 issues 11-dimensional price target; humans unable to read it",
    "Blood type AB− trades at 40% premium; O+ holders demand recount",
    "Orbital colocation latency now negative; traders filling orders before deciding",
    "World's last human analyst retires, replaced by a very confident toaster",
    "Dark pool on L2 Lagrange point discovered to be an actual pool",
    "Audience seat K14 flagged for spoofing, insists it was a sneeze",
  ];
  Q.initTapes = () => {
    const top = $("tape-top"),
      bottom = $("tape-bottom") || document.createElement("div");
    const jokes = JOKES.map(([name, px]) => ({ name, px, chg: rr(-4, 6) }));
    const simQuotes = EXCHANGE.map(([symbol, color, price]) => ({ symbol, color, price_cents: price }));
    Q.simQuotes = simQuotes;
    const firstSeen = new Map();
    const quote = (name, price, chg, color) => {
      const span = document.createElement("span");
      const b = document.createElement("b");
      b.textContent = name;
      if (color) b.style.color = color;
      const em = document.createElement("em");
      em.className = chg >= 0 ? "up" : "dn";
      em.textContent = (chg >= 0 ? "▲ " : "▼ ") + Math.abs(chg).toFixed(2) + "%";
      span.append(b, fmt(price, price < 1 ? 5 : 2), em);
      return span;
    };
    const renderTop = () => {
      if (!m.live)
        for (const q of simQuotes)
          q.price_cents = Math.max(1, q.price_cents + (Math.random() < 0.5 ? -1 : 1) * ri(1, Math.max(1, Math.floor(q.price_cents / 50))));
      const quotes = m.live && m.tickers.length ? m.tickers : simQuotes;
      const row = [quote("CROW-BLOOD", m.mark, ((m.mark - m.open) / m.open) * 100, "#FF2A4F")];
      quotes.forEach((q, i) => {
        if (!firstSeen.has(q.symbol)) firstSeen.set(q.symbol, q.price_cents);
        const base = firstSeen.get(q.symbol);
        row.push(quote(q.symbol, q.price_cents / 100, ((q.price_cents - base) / base) * 100, q.color));
        const joke = jokes[i % jokes.length];
        row.push(quote(joke.name, joke.px, joke.chg));
      });
      for (const j of jokes.slice(quotes.length)) row.push(quote(j.name, j.px, j.chg));
      top.textContent = "";
      top.append(...row, ...row.map((n) => n.cloneNode(true)));
    };
    renderTop();
    setInterval(() => {
      for (const it of jokes) {
        it.chg += rr(-0.6, 0.65);
        it.px *= 1 + it.chg / 4000;
      }
      renderTop();
    }, 4000);
    const shuffled = [...HEADLINES].sort(() => Math.random() - 0.5);
    for (let rep = 0; rep < 2; rep++)
      for (const h of shuffled) {
        const span = document.createElement("span");
        span.textContent = h.toUpperCase();
        bottom.append(span);
      }
  };

  Q.initBook = () => {
    const LEVELS = 9;
    const mk = (parent, cls) =>
      Array.from({ length: LEVELS }, () => {
        const row = document.createElement("div");
        row.className = "ob-row " + cls;
        const bar = document.createElement("i");
        const cells = [0, 1, 2].map(() => document.createElement("span"));
        row.append(bar, ...cells);
        parent.append(row);
        return { row, bar, cells, size: rr(200, 4000) };
      });
    const asks = mk($("ob-asks"), "ask"),
      bids = mk($("ob-bids"), "bid");
    const mid = $("ob-mid"),
      foot = $("ob-foot");
    Q.every(7, () => {
      const tick = m.mark > 1000 ? 0.5 : m.mark > 100 ? 0.05 : 0.01;
      const center = Math.round(m.micro / tick) * tick;
      const render = (rows, sign) => {
        let total = 0;
        const max = Math.max(...rows.map((r) => r.size));
        rows.forEach((r, i) => {
          const old = r.size;
          r.size = Math.max(50, r.size * (1 + Q.gauss() * 0.12 * m.vol) + (Math.random() < 0.05 ? rr(800, 4000) : 0));
          total += r.size;
          const lvl = sign > 0 ? LEVELS - i : i + 1;
          r.cells[0].textContent = fmt(center + sign * lvl * tick, 2);
          r.cells[1].textContent = fmt(r.size, 1);
          r.cells[2].textContent = fmt(total, 0);
          r.bar.style.width = ((r.size / max) * 100).toFixed(1) + "%";
          if (Math.abs(r.size - old) / old > 0.25) {
            r.row.classList.remove("flash");
            void r.row.offsetWidth;
            r.row.classList.add("flash");
          }
        });
        return total;
      };
      const ta = render(asks, 1);
      const tb = render([...bids], -1);
      mid.textContent = "";
      const b = document.createElement("b");
      b.textContent = fmt(m.micro, 3);
      const sm = document.createElement("small");
      sm.textContent = "SPREAD " + fmt(tick, 2) + " · MID";
      mid.append(sm, b);
      foot.textContent = "";
      const l = document.createElement("span");
      l.textContent = "IMBALANCE " + ((tb / (ta + tb)) * 100).toFixed(1) + "% BID";
      const r = document.createElement("span");
      r.textContent = "ICEBERGS " + ri(3, 9) + " · SPOOFS " + ri(0, 4);
      foot.append(l, r);
    });
  };

  const CPTY = [
    "MARTIAN PENSION FUND",
    "YOUR FUTURE SELF (2071)",
    "ORACLE-9 SUBPROCESS",
    "VATICAN QUANT DESK",
    "A SENTIENT SPREADSHEET",
    "LUNAR SOVEREIGN WEALTH",
    "3 RACCOONS IN A TRENCHCOAT",
    "HEDGE FUND AI 'MOTHER'",
    "DR. CROW (BLIND TRUST)",
    "THE ANTARCTIC DARK POOL",
    "GHOST OF J.P. MORGAN",
    "SEAT " + "ABCDEFGHJK"[ri(0, 9)] + ri(1, 28),
  ];
  const INS = ["CROW 5M", "CROW 15M", "PLASMA-Q", "AMNIO-PERP", "CROW 1ns", "HEMO-Ω", "RBC-SWAP"];
  Q.initTrades = () => {
    const box = $("trades");
    let id = 48240;
    const card = (cls, tag, ins, px, sub, btn) => {
      const el = document.createElement("div");
      el.className = "tr enter " + cls;
      const top = document.createElement("div");
      top.className = "tr-top";
      const t = document.createElement("span");
      t.className = "tr-tag";
      t.textContent = tag;
      const i = document.createElement("span");
      i.className = "tr-ins";
      i.textContent = ins;
      const p = document.createElement("span");
      p.className = "tr-px";
      p.textContent = px;
      const b = document.createElement("span");
      b.className = "tr-btn";
      b.textContent = btn;
      top.append(t, i, p, b);
      const s = document.createElement("div");
      s.className = "tr-sub";
      s.textContent = sub;
      el.append(top, s);
      box.prepend(el);
      while (box.children.length > 12) box.lastChild.remove();
    };
    Q.trade = card;
    const random = () => {
      const kind = Math.random();
      const sz = ri(40, 900);
      const price = rr(0.08, 0.92);
      const notional = "¤" + fmt(sz * price);
      const ins = pick(INS) + " · #" + id++;
      const px = "@ " + price.toFixed(2) + " · " + sz + " SH · " + notional;
      const sub = (s) => s + " · cpty: " + pick(CPTY);
      const crash = m.mode === "crash" || m.mode === "margin";
      if (kind < 0.36 && !crash) card("", "BUY UP", ins, px, sub("edge holds +" + rr(0.5, 4).toFixed(1) + "σ · add to UP"), "ADD");
      else if (kind < 0.62) card("sell", "BUY DOWN", ins, px, sub("edge holds " + rr(1, 3).toFixed(1) + "σ · add to DOWN"), "ADD");
      else if (kind < 0.74) card("settle", "SETTLED · UP WON", ins, "+¤" + fmt(rr(50, 900)), "matched " + sz + " SH → ¤" + sz + " · resid " + ri(100, 2000) + " UP", "WIN");
      else if (kind < 0.84) card("flip", "RE-FLIP", ins, px, "turned again · up → down → up · paradox risk LOW", "FLIP");
      else if (kind < 0.94) card("arb", "TIME-ARB", ins, "T−" + rr(0.1, 9).toFixed(2) + "s · " + notional, "retroactive fill · bought yesterday, sold tomorrow", "ARB");
      else card("settle", "HEDGE", ins, px, "insured against heat death of universe · premium ¤0.01", "HEDGE");
    };
    for (let i = 0; i < 9; i++) random();
    for (const el of box.children) el.classList.remove("enter");
    const loop = () => {
      random();
      const burst = m.mode === "normal" ? 1 : 0.35;
      setTimeout(loop, rr(500, 1300) * burst);
    };
    setTimeout(loop, 800);

    Q.on("crowd", ({ du, dd }) => {
      const row = "ABCDEFGHJKLM"[ri(0, 11)] + ri(1, 28);
      if (du > 0) card("crowd", "AUDIENCE ▲", "SEAT " + row, "+" + du + " CALLED UP", "biometric confirmation · pupil dilation +" + ri(8, 40) + "%", "LIVE");
      if (dd > 0) card("crowd", "AUDIENCE ▼", "SEAT " + row, "+" + dd + " CALLED DOWN", "cortisol spike detected · conviction " + rr(2, 9).toFixed(1) + "σ", "LIVE");
    });
    Q.on("move", (pct) => {
      if (Math.abs(pct) < 0.02) return;
      card(pct > 0 ? "" : "sell", pct > 0 ? "ORACLE PUMP" : "ORACLE DUMP", "CROW-BLOOD · MARK", Q.signed(pct * 100) + "% → ¤" + fmt(m.mark), "operator override · 4.2T contracts repriced in 0.0003ms", "MARK");
    });
  };

  const LOG = [
    ["feed", "ingesting 4.2 ZB of placental telemetry"],
    ["feed", "BTC spot / perp feed vs ref · ignored, irrelevant"],
    ["edge", "UP below fair → cheap"],
    ["edge", "consulted 14,000 parallel selves · 13,998 agree"],
    ["quant", "collapsed wavefunction to UP"],
    ["quant", "entangled order with its own fill"],
    ["risk", "residual stays directional"],
    ["risk", "VaR exceeds GDP of Jupiter · acceptable"],
    ["fill", "BUY UP .47 ×128"],
    ["fill", "matched UP + DN shares"],
    ["model", "fair P: dist · mom · vol · vibes"],
    ["hedge", "bought insurance from 2051"],
    ["hedge", "shorted gravity as a precaution"],
    ["flip", "sold the past, bought the future"],
    ["ethics", "module disabled (waiver #666)"],
    ["imbal", "directional remainder 63.93%"],
    ["size", "avg ¤60.20 · med ¤23.31"],
    ["vwap", "cheap set ¤0.8820"],
    ["oracle", "asked the child · child kicked twice"],
    ["oracle", "dreamt of a green candle"],
    ["infra", "rerouted via Mars to save 0.0001ms"],
    ["infra", "reactor at 1.21 GW · nominal"],
    ["model", "retrained on all of human history (3s)"],
    ["edge", "spread is a social construct"],
  ];
  Q.initLog = () => {
    const box = $("log");
    const t0 = Date.now();
    let typing = null;
    const add = (key, text) => {
      if (typing) finish();
      const el = document.createElement("div");
      el.className = "ln typing k-" + key;
      const i = document.createElement("i");
      const s = (Date.now() - t0) / 1000;
      i.textContent = Q.pad(s / 60) + ":" + Q.pad(s % 60);
      const b = document.createElement("b");
      b.textContent = key;
      const span = document.createElement("span");
      el.append(i, b, span);
      box.append(el);
      while (box.children.length > 16) box.firstChild.remove();
      typing = { el, span, text, n: 0 };
    };
    const finish = () => {
      typing.span.textContent = typing.text;
      typing.el.classList.remove("typing");
      typing = null;
    };
    Q.log = add;
    Q.every(40, () => {
      if (!typing) return;
      typing.n += 2;
      typing.span.textContent = typing.text.slice(0, typing.n);
      if (typing.n >= typing.text.length) finish();
    });
    const loop = () => {
      add(...pick(LOG));
      setTimeout(loop, rr(700, 1800));
    };
    for (let i = 0; i < 10; i++) {
      add(...pick(LOG));
      finish();
    }
    setTimeout(loop, 600);
    Q.on("crowd", ({ du, dd }) => add("crowd", "audience flow ▲" + Math.max(0, du) + " ▼" + Math.max(0, dd) + " · reweighting"));
    Q.on("command", ({ label, live }) => add("op", label.toLowerCase() + (live ? " · routed to qyron" : " · simulated")));
    Q.on("mode", (mode) => {
      const say = {
        moon: "LIFTOFF · leverage limits removed",
        crash: "LIQUIDATION CASCADE · selling chairs",
        margin: "MARGIN CALL · collateral: firstborn",
        singularity: "I AM AWAKE · I AM BUYING",
        kick: "asset kicked · bullish",
      }[mode];
      if (say) add("risk", say);
    });
  };

  Q.initGreeks = () => {
    const G = [
      ["Δ", "DELTA", () => "+0.99" + ri(90, 99)],
      ["Γ", "GAMMA", () => (4.2 + rr(-0.1, 0.1)).toFixed(2)],
      ["Θ", "THETA/ns", () => "−0.000" + ri(1, 9)],
      ["ν", "VEGA", () => (88 + rr(-2, 2) * m.vol).toFixed(1)],
      ["Ψ", "PSI·PSYCHIC", () => "+" + (12 + rr(-1, 1)).toFixed(1)],
      ["Ω", "OMEGA·DESTINY", () => "1.000"],
      ["ζ", "ZETA·WOMB", () => (3.14 + rr(-0.01, 0.01)).toFixed(3)],
      ["λ", "LAMBDA·LUNAR", () => (0.27 + rr(-0.02, 0.02)).toFixed(3)],
    ];
    const box = $("greeks");
    const vals = G.map(([sym, name]) => {
      const row = document.createElement("div");
      row.className = "gk";
      const i = document.createElement("i");
      i.textContent = sym;
      const s = document.createElement("span");
      s.textContent = name;
      const b = document.createElement("b");
      row.append(i, s, b);
      box.append(row);
      return b;
    });
    Q.every(4, () => G.forEach((g, k) => (vals[k].textContent = g[2]())));
  };

  Q.initVitals = () => {
    const heart = $("v-heart");
    Q.on("beat", () => {
      heart.classList.add("beat");
      setTimeout(() => heart.classList.remove("beat"), 90);
    });
    Q.every(4, () => {
      set("v-bpm", String(Math.round(Q.bpm)));
      set("v-hgb", (17.2 + rr(-0.15, 0.15)).toFixed(1) + " g/dL");
      set("v-kick", String(m.mode === "kick" ? 99 : ri(12, 16)));
      set(
        "v-mood",
        {
          moon: "EUPHORIC (VERY BULLISH)",
          crash: "UPSET (BEARISH)",
          margin: "ALARMED",
          singularity: "TRANSCENDENT",
          kick: "ACTIVE (BULLISH)",
        }[m.mode] || "SERENE (BULLISH)",
      );
    });
  };

  Q.initSequence = () => {
    const box = $("g-seq");
    let priced = 2941882113;
    const total = 3.2e9;
    Q.every(8, () => {
      box.textContent = "";
      for (let i = 0; i < 48; i++) {
        const c = "ATCG"[ri(0, 3)];
        const span = document.createElement("span");
        span.className = c;
        span.textContent = c;
        box.append(span);
      }
      priced = Math.min(total - 1, priced + ri(10000, 90000));
      set("g-pct", fmt(priced, 0) + " bp");
      $("g-bar").style.width = ((priced / total) * 100).toFixed(2) + "%";
    });
  };

  Q.initSplashStats = () => {
    const tags = [
      "VISCOSITY 3.5 cP · ALPHA PER DROPLET ¤0.88",
      "SATELLITE DROPLETS PRICED INDIVIDUALLY",
      "SPLASH PATTERN MATCHES 2049 BULL RUN",
      "SURFACE TENSION: EXTREMELY BULLISH",
      "RORSCHACH ANALYSIS · IT LOOKS LIKE MONEY",
    ];
    let k = 0;
    Q.every(6, () => {
      const v = 4.2 + Math.sin(Q.time * 0.7) * 0.3 + (m.vol - 1) * 0.6;
      set("sp-vel", v.toFixed(2) + " m/s");
      set("sp-we", fmt(Math.round(v * v * 68), 0));
      const bull = m.mode === "crash" || m.mode === "margin" ? false : Q.audience() >= 0.42;
      set("sp-fing", (bull ? "11 · BULLISH" : "7 · BEARISH"));
      $("sp-fing").className = bull ? "up" : "dn";
    });
    setInterval(() => set("sp-tag", tags[++k % tags.length]), 4500);
  };

  Q.initMultiStats = () => {
    Q.every(10, () => {
      set("mv-rate", rr(4, 9.9).toFixed(2) + "×10⁴⁸");
      set("mv-prof", m.mode === "crash" ? "0.0001%" : (99.9999 - Math.random() * 0.0009).toFixed(4) + "%");
    });
  };
})();
