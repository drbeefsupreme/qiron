"use strict";
(() => {
  const { C } = Q;
  const TAU = Math.PI * 2;
  const MONO = "'JetBrains Mono', ui-monospace, monospace";
  const DISP = "'Orbitron', 'JetBrains Mono', sans-serif";

  Q.initEquity = () => {
    const s = Q.canvas("c-equity");
    const pts = [];
    let v = 1;
    for (let i = 0; i < 140; i++) pts.push((v *= 1 + Math.abs(Q.gauss()) * 0.004 + 0.0012));
    let acc = 0;
    Q.every(30, (t, dt) => {
      acc += dt;
      if (acc > 0.18) {
        acc = 0;
        const boost = Q.m.mode === "crash" ? -0.01 : Q.m.mode === "moon" ? 0.01 : 0.0012;
        pts.push((v *= 1 + Math.abs(Q.gauss()) * 0.004 + boost));
        pts.shift();
      }
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const lo = Math.min(...pts),
        hi = Math.max(...pts);
      const y = (p) => h - 3 - ((p - lo) / (hi - lo || 1)) * (h - 8);
      const x = (i) => (i / (pts.length - 1)) * w;
      const col = Q.m.mode === "crash" ? C.red : C.green;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, Q.rgba(col, 0.35));
      g.addColorStop(1, Q.rgba(col, 0));
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p)) : ctx.moveTo(x(i), y(p))));
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p)) : ctx.moveTo(x(i), y(p))));
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(w - 2, y(pts[pts.length - 1]), 2.5, 0, TAU);
      ctx.fill();
      ctx.font = `600 9px ${MONO}`;
      ctx.fillStyle = Q.rgba(C.dim, 1);
      ctx.fillText("EQUITY · LOG SCALE · ∞ HORIZON", 4, 10);
    });
  };

  Q.initChart = () => {
    const s = Q.canvas("c-chart");
    const PERIOD = 1;
    const sub = Q.$("chart-sub");
    let candles = [],
      cur = null,
      start = 0,
      fan = [],
      fanAt = 0,
      wasLive = null;

    function backfill() {
      const out = [];
      let p = Q.m.mark;
      for (let i = 0; i < 180; i++) {
        const c = p;
        const o = c * (1 + Q.gauss() * 0.0034) + (Q.m.mark - c) * 0.06;
        out.push({
          o,
          c,
          h: Math.max(o, c) * (1 + Math.random() * 0.0012),
          l: Math.min(o, c) * (1 - Math.random() * 0.0012),
          v: Q.rr(0.15, 1),
        });
        p = o;
      }
      candles = out.reverse();
      cur = null;
    }
    function regenFan(steps) {
      const bias = { moon: 0.004, crash: -0.004, singularity: 0.006 }[Q.m.mode] ?? (Q.audience() - 0.5) * 0.002 + 0.0003;
      fan = [];
      for (let k = 0; k < 28; k++) {
        const path = [];
        let x = 1;
        for (let i = 0; i < steps; i++) path.push((x *= 1 + Q.gauss() * 0.0026 * Q.m.vol + bias));
        fan.push(path);
      }
    }
    backfill();
    Q.on("resync", backfill);

    const ema = (arr, n) => {
      const k = 2 / (n + 1);
      let e = arr[0];
      return arr.map((v) => (e = v * k + e * (1 - k)));
    };

    Q.every(30, (t) => {
      const price = Q.m.micro;
      const { ctx, w, h } = s;
      const padR = 58,
        padT = 26,
        padB = 6;
      const plotW = w - padR;
      const futureW = plotW * 0.22;
      const live = Q.m.live && Q.m.candles.length > 0;
      const slots = live ? Math.max(30, Q.m.candles.length) : 0;
      const step = live ? (plotW - futureW) / slots : Math.max(4, Math.min(8, plotW / 110));
      const n = live ? slots : Math.floor((plotW - futureW) / step);
      const futureSteps = Math.ceil(futureW / step);
      if (live !== wasLive) {
        wasLive = live;
        sub.textContent = (live ? "CANDLES 10s · ORACLE FEED" : "CANDLES 1s · SIMULATED") + " · EMA 9/21 · BB(20,2) · T+ FORECAST LICENSED FROM 2051";
      }

      if (live) {
        if (fan.length === 0 || fan[0].length !== futureSteps || t - fanAt > 2) {
          fanAt = t;
          regenFan(futureSteps);
        }
      } else if (!cur || t - start >= PERIOD) {
        if (cur) {
          candles.push(cur);
          if (candles.length > 400) candles.shift();
        }
        const o = cur ? cur.c : candles[candles.length - 1].c;
        cur = { o, h: Math.max(o, price), l: Math.min(o, price), c: price, v: 0 };
        start = t;
        regenFan(futureSteps);
      }
      if (!live) {
        cur.c = price;
        cur.h = Math.max(cur.h, price);
        cur.l = Math.min(cur.l, price);
        cur.v += Q.rr(0.005, 0.05) * Q.m.vol;
      }

      const all = live
        ? Q.m.candles.map((k) => ({
            o: k.open / 100,
            h: k.high / 100,
            l: k.low / 100,
            c: k.close / 100,
            v: Math.max(0.02, (k.high - k.low + Math.abs(k.close - k.open)) / 100),
          }))
        : candles.concat([cur]);
      const last = all[all.length - 1];
      const vis = all.slice(-n);
      const closes = all.map((c) => c.c);
      const e9 = ema(closes, 9).slice(-n),
        e21 = ema(closes, 21).slice(-n);
      const bb = vis.map((_, i) => {
        const idx = all.length - vis.length + i;
        const win = closes.slice(Math.max(0, idx - 19), idx + 1);
        const mean = win.reduce((a, b) => a + b, 0) / win.length;
        const sd = Math.sqrt(win.reduce((a, b) => a + (b - mean) ** 2, 0) / win.length);
        return [mean + 2 * sd, mean - 2 * sd];
      });

      let lo = Infinity,
        hi = -Infinity;
      for (const c of vis) {
        lo = Math.min(lo, c.l);
        hi = Math.max(hi, c.h);
      }
      for (const b of bb) {
        lo = Math.min(lo, b[1]);
        hi = Math.max(hi, b[0]);
      }
      for (const path of fan)
        for (const r of path) {
          lo = Math.min(lo, last.c * r);
          hi = Math.max(hi, last.c * r);
        }
      const span = hi - lo || 1;
      lo -= span * 0.06;
      hi += span * 0.06;
      const volH = (h - padT - padB) * 0.17;
      const priceH = h - padT - padB - volH;
      const Y = (p) => padT + ((hi - p) / (hi - lo)) * priceH;
      const X = (i) => i * step + step / 2;
      const nowX = X(vis.length - 1);

      ctx.clearRect(0, 0, w, h);
      ctx.font = `600 9px ${MONO}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      for (let i = 0; i <= 6; i++) {
        const p = lo + ((hi - lo) * i) / 6;
        const y = Y(p);
        ctx.fillStyle = "rgba(90,190,255,0.07)";
        ctx.fillRect(0, Math.round(y), plotW, 1);
        ctx.fillStyle = C.dim;
        ctx.fillText(Q.fmt(p, 2), plotW + 6, y);
      }
      for (let i = vis.length - 1; i >= 0; i -= 15) {
        ctx.fillStyle = "rgba(90,190,255,0.05)";
        ctx.fillRect(Math.round(X(i)), padT, 1, priceH + volH);
      }

      const fz = ctx.createLinearGradient(nowX, 0, plotW, 0);
      fz.addColorStop(0, Q.rgba(C.magenta, 0.12));
      fz.addColorStop(1, Q.rgba(C.violet, 0.02));
      ctx.fillStyle = fz;
      ctx.fillRect(nowX, padT - 12, plotW - nowX, priceH + volH + 12);
      ctx.strokeStyle = Q.rgba(C.magenta, 0.8);
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(nowX + 0.5, padT - 12);
      ctx.lineTo(nowX + 0.5, h - padB);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.magenta;
      ctx.font = `700 9px ${MONO}`;
      ctx.fillText("◀ NOW", nowX + 4, padT - 6);
      ctx.textAlign = "right";
      ctx.fillText("PRECOG T+" + futureSteps * (live ? 10 : 1) + "s", plotW - 4, padT - 6);
      ctx.fillStyle = Q.rgba(C.magenta, 0.7);
      ctx.fillText("LICENSED FROM 2051", plotW - 4, h - padB - volH - 6);
      ctx.textAlign = "left";

      ctx.beginPath();
      bb.forEach((b, i) => (i ? ctx.lineTo(X(i), Y(b[0])) : ctx.moveTo(X(i), Y(b[0]))));
      for (let i = bb.length - 1; i >= 0; i--) ctx.lineTo(X(i), Y(bb[i][1]));
      ctx.closePath();
      ctx.fillStyle = Q.rgba(C.violet, 0.08);
      ctx.fill();

      const vmax = Math.max(...vis.map((c) => c.v)) || 1;
      vis.forEach((c, i) => {
        const vh = (c.v / vmax) * volH;
        ctx.fillStyle = Q.rgba(c.c >= c.o ? C.green : C.red, 0.35);
        ctx.fillRect(X(i) - step * 0.35, h - padB - vh, step * 0.7, vh);
      });

      vis.forEach((c, i) => {
        const up = c.c >= c.o;
        const col = up ? C.green : C.red;
        const x = X(i);
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x), Y(c.h), 1, Math.max(1, Y(c.l) - Y(c.h)));
        const top = Y(Math.max(c.o, c.c)),
          bot = Y(Math.min(c.o, c.c));
        if (i === vis.length - 1) {
          ctx.shadowColor = col;
          ctx.shadowBlur = 12;
        }
        ctx.fillRect(Math.round(x - step * 0.35), top, Math.max(2, Math.round(step * 0.7)), Math.max(1, bot - top));
        ctx.shadowBlur = 0;
      });

      const line = (arr, col, width) => {
        ctx.beginPath();
        arr.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      line(e21, Q.rgba(C.amber, 0.85), 1.2);
      line(e9, Q.rgba(C.cyan, 0.95), 1.2);

      const fx = (i) => nowX + (i + 1) * step;
      ctx.lineWidth = 1;
      for (const path of fan) {
        const up = path[path.length - 1] >= 1;
        ctx.strokeStyle = Q.rgba(up ? C.green : C.red, 0.16);
        ctx.beginPath();
        ctx.moveTo(nowX, Y(last.c));
        path.forEach((r, i) => ctx.lineTo(fx(i), Y(last.c * r)));
        ctx.stroke();
      }
      const median = [],
        p10 = [],
        p90 = [];
      for (let i = 0; i < futureSteps; i++) {
        const col = fan.map((p) => p[i]).sort((a, b) => a - b);
        median.push(col[col.length >> 1]);
        p10.push(col[Math.floor(col.length * 0.1)]);
        p90.push(col[Math.floor(col.length * 0.9)]);
      }
      ctx.beginPath();
      ctx.moveTo(nowX, Y(last.c));
      p90.forEach((r, i) => ctx.lineTo(fx(i), Y(last.c * r)));
      for (let i = futureSteps - 1; i >= 0; i--) ctx.lineTo(fx(i), Y(last.c * p10[i]));
      ctx.closePath();
      ctx.fillStyle = Q.rgba(C.magenta, 0.1);
      ctx.fill();
      ctx.strokeStyle = C.magenta;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.shadowColor = C.magenta;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(nowX, Y(last.c));
      median.forEach((r, i) => ctx.lineTo(fx(i), Y(last.c * r)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = Q.rgba(C.magenta, 0.55);
      ctx.lineWidth = 1;
      for (let i = 1; i < futureSteps; i += 2) {
        const o = last.c * median[i - 1],
          c = last.c * median[i];
        const top = Y(Math.max(o, c)),
          bot = Y(Math.min(o, c));
        ctx.strokeRect(Math.round(fx(i) - step * 0.35) + 0.5, top + 0.5, Math.max(2, step * 0.7), Math.max(2, bot - top));
      }

      const target = Q.m.mark * 1.0042;
      if (target < hi) {
        const ty = Y(target);
        ctx.strokeStyle = Q.rgba(C.amber, 0.7);
        ctx.setLineDash([8, 4]);
        ctx.beginPath();
        ctx.moveTo(0, ty);
        ctx.lineTo(plotW, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.amber;
        ctx.font = `700 9px ${MONO}`;
        ctx.fillText("ORACLE TARGET ▲", 6, ty - 7);
      }

      const up = last.c >= last.o;
      const col = up ? C.green : C.red;
      const ly = Y(last.c);
      ctx.strokeStyle = Q.rgba(col, 0.6);
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(plotW, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col;
      ctx.fillRect(plotW + 1, ly - 8, padR - 2, 16);
      ctx.fillStyle = "#02050a";
      ctx.font = `800 10px ${MONO}`;
      ctx.fillText(Q.fmt(last.c, 3), plotW + 5, ly + 0.5);

      ctx.font = `800 11px ${MONO}`;
      ctx.fillStyle = "#fff";
      ctx.fillText("CROW-BLOOD PERP · ¤/mL", 6, 9);
      const lab = (x, k, v, c) => {
        ctx.fillStyle = C.dim;
        ctx.fillText(k, x, 9);
        const kw = ctx.measureText(k).width;
        ctx.fillStyle = c;
        ctx.fillText(v, x + kw + 3, 9);
        return x + kw + ctx.measureText(v).width + 12;
      };
      ctx.font = `700 10px ${MONO}`;
      let x = 172;
      x = lab(x, "O", Q.fmt(last.o, 2), col);
      x = lab(x, "H", Q.fmt(last.h, 2), col);
      x = lab(x, "L", Q.fmt(last.l, 2), col);
      x = lab(x, "C", Q.fmt(last.c, 3), col);
      x = lab(x, "EMA9", Q.fmt(e9[e9.length - 1], 2), C.cyan);
      lab(x, "EMA21", Q.fmt(e21[e21.length - 1], 2), C.amber);
    });
  };

  Q.initSeats = () => {
    let seats = [],
      you = null;
    const s = Q.canvas("c-seats", {
      onResize: (st) => {
        const { w, h } = st;
        seats = [];
        const rows = 12;
        const y0 = h * 0.24,
          y1 = h * 0.97;
        const dr = (y1 - y0) / rows;
        const R0 = w * 0.9;
        const cx = w / 2,
          cy = y0 - R0;
        const pitch = Math.max(5, dr * 0.95);
        for (let row = 0; row < rows; row++) {
          const Rr = R0 + row * dr;
          const half = Math.asin(Math.min(0.99, (w * (0.34 + row * 0.011)) / Rr));
          const count = Math.floor((2 * half * Rr) / pitch);
          for (let i = 0; i < count; i++) {
            const f = i / (count - 1);
            if (Math.abs(f - 0.3) < 0.025 || Math.abs(f - 0.7) < 0.025) continue;
            const a = Math.PI / 2 - half + f * 2 * half;
            seats.push({
              x: cx + Math.cos(a) * Rr,
              y: cy + Math.sin(a) * Rr,
              row,
              k1: Math.random(),
              k2: Math.random(),
              ph: Math.random() * TAU,
              state: 0,
              flash: 0,
            });
          }
        }
        you = seats.filter((p) => p.row === 0).sort((a, b) => Math.abs(a.x - w * 0.42) - Math.abs(b.x - w * 0.42))[0];
        st.size = Math.max(2, Math.min(pitch * 0.36, dr * 0.36));
      },
    });

    Q.every(24, (t, dt) => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const f = Q.audience();
      const active = Q.clamp(0.4 + (Q.m.up + Q.m.down) / 50, 0.4, 0.97);

      const sw = w * 0.56,
        sx = (w - sw) / 2,
        sy = h * 0.03,
        shh = h * 0.12;
      const g = ctx.createLinearGradient(0, sy, 0, sy + shh);
      g.addColorStop(0, "rgba(255,194,61,0.25)");
      g.addColorStop(1, "rgba(255,194,61,0.02)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + sw, sy);
      ctx.lineTo(sx + sw + w * 0.05, sy + shh);
      ctx.lineTo(sx - w * 0.05, sy + shh);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = Q.rgba(C.amber, 0.5);
      ctx.stroke();
      ctx.fillStyle = C.amber;
      ctx.shadowColor = C.amber;
      ctx.shadowBlur = 12;
      const blink = Math.sin(t * 8) > -0.6 ? 1 : 0.4;
      ctx.globalAlpha = blink;
      ctx.fillRect(sx + sw * 0.12, sy + shh * 0.25, sw * 0.76, Math.max(2, shh * 0.18));
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.font = `700 ${Math.max(8, h * 0.045)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";
      ctx.fillText("STAGE · QYRON MATRIX", w / 2, sy + shh * 0.72);

      const size = s.size || 3;
      for (const p of seats) {
        const on = p.k2 < active;
        const state = on ? (p.k1 < f ? 1 : -1) : 0;
        if (state !== p.state) {
          if (p.state !== 0 || state !== 0) p.flash = 1;
          p.state = state;
        }
        p.flash = Math.max(0, p.flash - dt * 1.6);
        let col;
        if (state === 1) col = C.green;
        else if (state === -1) col = C.red;
        else col = "#4a6a8c";
        const a = state ? 0.55 + 0.45 * Math.sin(t * 2.4 + p.ph) : 0.18 + 0.12 * Math.sin(t * 1.3 + p.ph);
        ctx.globalAlpha = Q.clamp(a, 0.05, 1);
        ctx.fillStyle = col;
        ctx.fillRect(p.x - size, p.y - size * 0.8, size * 2, size * 1.6);
        if (p.flash > 0) {
          ctx.globalAlpha = p.flash;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, size + (1 - p.flash) * 10, 0, TAU);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      if (you) {
        const pulse = 1 + 0.3 * Math.sin(t * 5);
        ctx.strokeStyle = C.cyan;
        ctx.fillStyle = C.cyan;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(you.x, you.y, size * 2.4 * pulse, 0, TAU);
        ctx.stroke();
        ctx.font = `800 ${Math.max(8, h * 0.042)}px ${MONO}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText("YOU ◉", you.x - size * 3.2, you.y);
      }
      const sy2 = h * 0.2 + ((t * 0.25) % 1) * h * 0.8;
      const sg = ctx.createLinearGradient(0, sy2 - 14, 0, sy2);
      sg.addColorStop(0, Q.rgba(C.magenta, 0));
      sg.addColorStop(1, Q.rgba(C.magenta, 0.22));
      ctx.fillStyle = sg;
      ctx.fillRect(0, sy2 - 14, w, 14);
      ctx.textAlign = "left";
      ctx.font = `600 9px ${MONO}`;
      ctx.fillStyle = C.dim;
      ctx.fillText("SEATS " + seats.length + " · BIOMETRIC LOCK " + (active * 100).toFixed(1) + "%", 4, h - 6);
    }, s.c);
  };

  Q.initGauges = () => {
    const s = Q.canvas("c-gauges");
    const vals = [0.8, 0.9, 0.75];
    Q.every(24, (t, dt) => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const mode = Q.m.mode;
      const targets = [
        mode === "crash" || mode === "margin" ? 0.06 : mode === "moon" ? 1 : 0.62 + 0.25 * Q.audience(),
        mode === "crash" ? 0.3 : 0.97,
        mode === "margin" ? 1 : mode === "moon" ? 0.95 : 0.74,
      ];
      const labels = [
        ["GREED", (v) => Math.round(v * 150) + "%"],
        ["HUBRIS", (v) => (v > 0.92 ? "∞" : Math.round(v * 100) + "%")],
        ["LEVERAGE", (v) => "10^" + Math.round(v * 12) + "×"],
      ];
      const gw = w / 3;
      const rad = Math.min(gw * 0.4, h * 0.62);
      for (let i = 0; i < 3; i++) {
        vals[i] += (targets[i] - vals[i]) * Math.min(1, dt * 2.5) + Q.gauss() * 0.012;
        vals[i] = Q.clamp(vals[i], 0, 1);
        const cx = gw * i + gw / 2,
          cy = h * 0.72;
        const a0 = Math.PI * 0.85,
          a1 = Math.PI * 2.15;
        ctx.lineCap = "butt";
        ctx.lineWidth = Math.max(3, rad * 0.16);
        ctx.strokeStyle = "rgba(90,190,255,0.1)";
        ctx.beginPath();
        ctx.arc(cx, cy, rad, a0, a1);
        ctx.stroke();
        const g = ctx.createLinearGradient(cx - rad, 0, cx + rad, 0);
        g.addColorStop(0, C.green);
        g.addColorStop(0.55, C.amber);
        g.addColorStop(1, C.red);
        ctx.strokeStyle = g;
        ctx.shadowColor = vals[i] > 0.7 ? C.red : C.green;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, a0, a0 + (a1 - a0) * vals[i]);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1;
        ctx.strokeStyle = Q.rgba(C.dim, 0.7);
        ctx.beginPath();
        for (let k = 0; k <= 10; k++) {
          const a = a0 + ((a1 - a0) * k) / 10;
          ctx.moveTo(cx + Math.cos(a) * (rad - rad * 0.2), cy + Math.sin(a) * (rad - rad * 0.2));
          ctx.lineTo(cx + Math.cos(a) * (rad - rad * 0.3), cy + Math.sin(a) * (rad - rad * 0.3));
        }
        ctx.stroke();
        const na = a0 + (a1 - a0) * vals[i];
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(na) * rad * 0.85, cy + Math.sin(na) * rad * 0.85);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, TAU);
        ctx.fill();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${Math.max(10, rad * 0.42)}px ${DISP}`;
        ctx.fillStyle = vals[i] > 0.8 ? C.red : vals[i] > 0.5 ? C.amber : C.green;
        ctx.fillText(labels[i][1](vals[i]), cx, cy + rad * 0.42);
        ctx.font = `700 ${Math.max(8, rad * 0.22)}px ${MONO}`;
        ctx.fillStyle = C.dim;
        ctx.fillText(labels[i][0], cx, cy - rad * 0.38);
      }
    });
  };

  Q.initEcg = () => {
    let buf1, buf2;
    const s = Q.canvas("c-ecg", {
      onResize: ({ w }) => {
        buf1 = new Float32Array(Math.ceil(w) + 2).fill(NaN);
        buf2 = new Float32Array(Math.ceil(w) + 2).fill(NaN);
      },
    });
    let head = 0,
      phase = 0,
      phase2 = 0,
      lastBeat = 0;
    const g = (x, m, sd) => Math.exp(-(((x - m) / sd) ** 2));
    const ecg = (p) => 0.12 * g(p, 0.16, 0.03) - 0.14 * g(p, 0.34, 0.012) + 1.0 * g(p, 0.37, 0.014) - 0.3 * g(p, 0.4, 0.014) + 0.28 * g(p, 0.62, 0.055);
    const pleth = (p) => 0.9 * g(p, 0.3, 0.09) + 0.35 * g(p, 0.55, 0.08);
    Q.bpm = 148;
    Q.every(60, (t, dt) => {
      const { ctx, w, h } = s;
      const target = Q.m.mode === "kick" ? 196 : Q.m.mode === "crash" ? 182 : Q.m.mode === "singularity" ? 240 : 146 + 6 * Math.sin(t * 0.17);
      Q.bpm += (target - Q.bpm) * Math.min(1, dt * 0.8);
      const speed = w / 2.6;
      const steps = Math.max(1, Math.round(speed * dt));
      for (let i = 0; i < steps; i++) {
        phase += (Q.bpm / 60) * (dt / steps);
        phase2 += (Q.bpm / 60) * (dt / steps);
        if (phase >= 1) {
          phase -= 1;
          lastBeat = t;
          Q.emit("beat");
        }
        if (phase2 >= 1) phase2 -= 1;
        head = (head + 1) % buf1.length;
        buf1[head] = ecg(phase) + Q.gauss() * 0.015;
        buf2[head] = pleth((phase2 + 0.8) % 1) + Q.gauss() * 0.01;
      }
      for (let k = 1; k < 14; k++) {
        buf1[(head + k) % buf1.length] = NaN;
        buf2[(head + k) % buf2.length] = NaN;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(43,255,136,0.05)";
      for (let x = 0; x < w; x += 12) ctx.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += 12) ctx.fillRect(0, y, w, 1);
      const trace = (buf, y0, amp, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.shadowColor = col;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        let pen = false;
        for (let x = 0; x < buf.length; x++) {
          const v = buf[x];
          if (Number.isNaN(v)) {
            pen = false;
            continue;
          }
          const y = y0 - v * amp;
          if (pen) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          pen = true;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff";
        const hv = buf[head];
        if (!Number.isNaN(hv)) {
          ctx.beginPath();
          ctx.arc(head, y0 - hv * amp, 2.2, 0, TAU);
          ctx.fill();
        }
      };
      trace(buf1, h * 0.52, h * 0.38, C.green);
      trace(buf2, h * 0.93, h * 0.2, C.amber);
      ctx.font = `700 9px ${MONO}`;
      ctx.fillStyle = C.green;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("FETAL ECG · II · 25mm/s", 5, 4);
      ctx.fillStyle = C.amber;
      ctx.fillText("UMBILICAL FLOW · PLETH", 5, h * 0.6);
      if (t - lastBeat < 0.12) {
        ctx.fillStyle = "rgba(43,255,136,0.06)";
        ctx.fillRect(0, 0, w, h);
      }
    }, s.c);
  };

  Q.initSurface = () => {
    const s = Q.canvas("c-surface");
    const NX = 26,
      NY = 18;
    const ramp = [C.violet, C.blue, C.cyan, C.green, C.amber, C.red];
    Q.every(30, (t) => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const yaw = 0.7 + Math.sin(t * 0.25) * 0.5;
      const pitch = 0.62;
      const scale = Math.min(w, h * 1.5) * 0.42;
      const cx = w / 2,
        cy = h * 0.58;
      const chaos = Q.m.vol;
      const z = (x, y) =>
        0.25 + 0.9 * (x - 0.5) ** 2 + 0.25 * Math.sin(y * 5 + t * 1.2) * 0.4 + 0.08 * chaos * Math.sin(x * 9 + y * 7 + t * 3) + 0.12 * Math.exp(-((x - 0.5) ** 2 + (y - 0.8) ** 2) * 18);
      const P = (x, y, zz) => {
        const X = x - 0.5,
          Y = y - 0.5;
        const rx = X * Math.cos(yaw) - Y * Math.sin(yaw);
        const ry = X * Math.sin(yaw) + Y * Math.cos(yaw);
        return [cx + rx * scale * 1.5, cy + ry * scale * Math.sin(pitch) - zz * scale * 0.8];
      };
      const grid = [];
      for (let i = 0; i < NX; i++) {
        grid.push([]);
        for (let j = 0; j < NY; j++) {
          const x = i / (NX - 1),
            y = j / (NY - 1);
          const zz = z(x, y);
          grid[i].push([...P(x, y, zz), zz]);
        }
      }
      ctx.strokeStyle = "rgba(90,190,255,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [a, b] of [
        [[0, 0], [1, 0]],
        [[1, 0], [1, 1]],
        [[1, 1], [0, 1]],
        [[0, 1], [0, 0]],
      ]) {
        const p = P(a[0], a[1], 0),
          q = P(b[0], b[1], 0);
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
      const bins = ramp.map(() => []);
      const bin = (zz) => Math.min(ramp.length - 1, Math.max(0, Math.floor(((zz - 0.15) / 0.75) * ramp.length)));
      for (let i = 0; i < NX; i++)
        for (let j = 0; j < NY; j++) {
          const p = grid[i][j];
          if (i + 1 < NX) bins[bin((p[2] + grid[i + 1][j][2]) / 2)].push(p, grid[i + 1][j]);
          if (j + 1 < NY) bins[bin((p[2] + grid[i][j + 1][2]) / 2)].push(p, grid[i][j + 1]);
        }
      bins.forEach((segs, k) => {
        ctx.strokeStyle = Q.rgba(ramp[k], 0.75);
        ctx.beginPath();
        for (let n = 0; n < segs.length; n += 2) {
          ctx.moveTo(segs[n][0], segs[n][1]);
          ctx.lineTo(segs[n + 1][0], segs[n + 1][1]);
        }
        ctx.stroke();
      });
      let peak = grid[0][0];
      for (const col of grid) for (const p of col) if (p[2] > peak[2]) peak = p;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(peak[0], peak[1], 3, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(peak[0], peak[1]);
      ctx.lineTo(peak[0] + 18, peak[1] - 14);
      ctx.stroke();
      ctx.font = `700 9px ${MONO}`;
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      ctx.fillText("IV " + (peak[2] * 100).toFixed(1) + "%", peak[0] + 20, peak[1] - 16);
      ctx.fillStyle = C.dim;
      ctx.fillText("STRIKE →", 6, h - 8);
      ctx.textAlign = "right";
      ctx.fillText("GESTATION WK →", w - 6, h - 8);
      ctx.textAlign = "left";
      ctx.fillText("SKEW +4.20 · KURT 11.0 · SMILE: SMUG", 6, 12);
    });
  };

  Q.initHelix = () => {
    const s = Q.canvas("c-helix");
    const BASES = "ATCG";
    const COL = { A: C.green, T: C.red, C: C.cyan, G: C.amber };
    const seq = Array.from({ length: 400 }, () => BASES[(Math.random() * 4) | 0]);
    Q.every(30, (t) => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const cy = h / 2,
        amp = h * 0.36;
      const k = (TAU / w) * 1.6;
      const off = t * 1.6 * (Q.m.mode === "singularity" ? 4 : 1);
      const rungs = 30;
      const items = [];
      for (let i = 0; i <= rungs; i++) {
        const x = (i / rungs) * w;
        const a = x * k + off;
        items.push({ x, y1: cy + Math.sin(a) * amp, y2: cy - Math.sin(a) * amp, d: Math.cos(a), base: seq[(i + Math.floor(off * 2)) % seq.length] });
      }
      for (const it of items) {
        const pair = { A: "T", T: "A", C: "G", G: "C" }[it.base];
        const mid = (it.y1 + it.y2) / 2;
        const alpha = 0.3 + 0.5 * Math.abs(it.d);
        ctx.lineWidth = 2;
        ctx.strokeStyle = Q.rgba(COL[it.base], alpha);
        ctx.beginPath();
        ctx.moveTo(it.x, it.y1);
        ctx.lineTo(it.x, mid);
        ctx.stroke();
        ctx.strokeStyle = Q.rgba(COL[pair], alpha);
        ctx.beginPath();
        ctx.moveTo(it.x, mid);
        ctx.lineTo(it.x, it.y2);
        ctx.stroke();
      }
      const strand = (sign, col) => {
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const y = cy + sign * Math.sin(x * k + off) * amp;
          if (x) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      };
      strand(1, Q.rgba(C.magenta, 0.9));
      strand(-1, Q.rgba(C.cyan, 0.9));
      ctx.font = `800 9px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const it of items) {
        if (it.d < 0.3) continue;
        ctx.fillStyle = "#fff";
        ctx.fillText(it.base, it.x, it.y1 + (it.y1 > cy ? 9 : -9));
      }
      const gx = (((t * 40) % (w + 120)) - 60) | 0;
      ctx.strokeStyle = Q.rgba(C.amber, 0.85);
      ctx.strokeRect(gx, cy - amp - 6, 46, amp * 2 + 12);
      ctx.fillStyle = C.amber;
      ctx.textAlign = "left";
      ctx.fillText("CROW-7 ▲", gx + 2, cy - amp - 12 < 6 ? 8 : cy - amp - 12);
    }, s.c);
  };

  Q.initMulti = () => {
    const s = Q.canvas("c-multi");
    let paths = [],
      born = 0;
    const N = 150,
      STEPS = 90;
    function regen() {
      paths = [];
      const drift = { crash: -0.006, moon: 0.008 }[Q.m.mode] ?? 0.0022;
      for (let k = 0; k < N; k++) {
        const p = [];
        let v = 0;
        for (let i = 0; i < STEPS; i++) p.push((v += Q.gauss() * 0.02 * Math.sqrt(Q.m.vol) + drift));
        paths.push(p);
      }
      paths.sort((a, b) => a[STEPS - 1] - b[STEPS - 1]);
      born = Q.time;
    }
    regen();
    Q.on("mode", regen);
    const past = [];
    let v = 0;
    for (let i = 0; i < 60; i++) past.unshift((v -= Q.gauss() * 0.015 + 0.004));
    Q.every(30, (t) => {
      if (t - born > 6.5) regen();
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const nowX = w * 0.3;
      const grow = Math.min(1, (t - born) / 2.2);
      const shown = Math.max(2, Math.floor(STEPS * grow));
      let lo = Math.min(...past),
        hi = Math.max(...past);
      for (const p of paths) {
        lo = Math.min(lo, p[STEPS - 1], ...p.slice(0, 1));
        hi = Math.max(hi, p[STEPS - 1]);
      }
      lo = Math.min(lo, -0.5);
      hi = Math.max(hi, 0.6);
      const Y = (v) => h * 0.9 - ((v - lo) / (hi - lo)) * h * 0.8;
      const Xp = (i) => (i / (past.length - 1)) * nowX;
      const Xf = (i) => nowX + (i / (STEPS - 1)) * (w - nowX - 4);
      ctx.fillStyle = "rgba(90,190,255,0.06)";
      for (let i = 0; i < 5; i++) ctx.fillRect(0, h * 0.1 + i * h * 0.2, w, 1);
      ctx.fillStyle = Q.rgba(C.text, 0.3);
      ctx.fillRect(0, Y(0), w, 1);
      ctx.lineWidth = 1;
      paths.forEach((p, k) => {
        const good = p[STEPS - 1] > 0;
        ctx.strokeStyle = Q.rgba(good ? C.green : C.red, good ? 0.13 : 0.22);
        ctx.beginPath();
        ctx.moveTo(nowX, Y(0));
        for (let i = 0; i < shown; i++) ctx.lineTo(Xf(i), Y(p[i]));
        ctx.stroke();
        if (k === N - 7) {
          ctx.strokeStyle = C.cyan;
          ctx.lineWidth = 2;
          ctx.shadowColor = C.cyan;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(nowX, Y(0));
          for (let i = 0; i < shown; i++) ctx.lineTo(Xf(i), Y(p[i]));
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.lineWidth = 1;
          ctx.fillStyle = C.cyan;
          ctx.font = `800 9px ${MONO}`;
          ctx.textAlign = "right";
          ctx.fillText("THIS UNIVERSE ▸", Xf(shown - 1) - 6, Y(p[shown - 1]) - 8);
        }
      });
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      past.forEach((v, i) => (i ? ctx.lineTo(Xp(i), Y(v - past[past.length - 1])) : ctx.moveTo(Xp(i), Y(v - past[past.length - 1]))));
      ctx.stroke();
      ctx.strokeStyle = Q.rgba(C.violet, 0.8);
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(nowX, 4);
      ctx.lineTo(nowX, h - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 9px ${MONO}`;
      ctx.textAlign = "left";
      ctx.fillStyle = C.dim;
      ctx.fillText("REALIZED", 4, 10);
      ctx.fillStyle = C.violet;
      ctx.fillText("◆ BRANCH POINT", nowX + 4, 10);
      ctx.fillStyle = C.dim;
      ctx.textAlign = "right";
      ctx.fillText("COLLAPSE IN " + Math.max(0, 6.5 - (t - born)).toFixed(1) + "s", w - 4, 10);
    });
  };

  Q.initLed = () => {
    let mask = null;
    const s = Q.canvas("c-led", { onResize: () => (mask = null) });
    const src = document.createElement("canvas");
    const comp = window.QyronCanvas ? window.QyronCanvas(src) : null;
    const simCandles = [];
    let simAt = 0,
      fed = false;
    Q.on("scene", (d) => {
      if (!comp) return;
      comp.update(d);
      fed = true;
    });
    Q.on("link", (live) => {
      Q.$("led-sub").textContent = live ? "ON AIR · 128 × 96" : "SIM FEED · 128 × 96";
    });
    function simScene(t) {
      const cents = Math.round(Q.m.mark * 100);
      const bucket = Math.floor(t / 10);
      const lastCandle = simCandles[simCandles.length - 1];
      if (lastCandle && lastCandle.bucket === bucket) {
        lastCandle.high = Math.max(lastCandle.high, cents);
        lastCandle.low = Math.min(lastCandle.low, cents);
        lastCandle.close = cents;
      } else {
        simCandles.push({ bucket, open: lastCandle ? lastCandle.close : cents, high: cents, low: cents, close: cents });
        if (simCandles.length > 24) simCandles.shift();
      }
      return {
        mode: "blood",
        widgets: ["chart", "price", "interest"],
        melt: 0,
        hue: 0,
        brightness: 255,
        mark_cents: cents,
        candles: simCandles.map((k) => ({ ...k, low: Math.max(1, k.low) })),
        tickers: Q.simQuotes || [],
        long_oi_cents: Math.round(Q.m.longOi * 100),
        short_oi_cents: Math.round(Q.m.shortOi * 100),
        layers: [],
      };
    }
    function buildMask(w, h, dpr, x, y, cw, ch) {
      const c = document.createElement("canvas");
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const g = c.getContext("2d");
      const cell = (cw * dpr) / 128;
      if (cell >= 2.6) {
        g.fillStyle = "rgba(0,0,0,0.55)";
        for (let i = 0; i <= 128; i++) g.fillRect(Math.round(x * dpr + i * cell), Math.round(y * dpr), 1, Math.round(ch * dpr));
        for (let j = 0; j <= 96; j++) g.fillRect(Math.round(x * dpr), Math.round(y * dpr + j * cell), Math.round(cw * dpr), 1);
      } else {
        g.fillStyle = "rgba(0,0,0,0.3)";
        for (let j = 0; j < c.height; j += 2) g.fillRect(0, j, c.width, 1);
      }
      return { c, w, h };
    }
    Q.every(30, (t) => {
      const { ctx, w, h, dpr } = s;
      ctx.clearRect(0, 0, w, h);
      const cw = Math.min(w, (h * 4) / 3),
        ch = (cw * 3) / 4;
      const x = (w - cw) / 2,
        y = (h - ch) / 2;
      if (comp && !Q.m.live && t - simAt > 1) {
        simAt = t;
        comp.update(simScene(t));
        fed = true;
      }
      ctx.fillStyle = "#000";
      ctx.fillRect(x, y, cw, ch);
      if (comp && fed) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(src, x, y, cw, ch);
        if (!mask || mask.w !== w || mask.h !== h) mask = buildMask(w, h, dpr, x, y, cw, ch);
        ctx.drawImage(mask.c, 0, 0, w, h);
      } else {
        ctx.fillStyle = Q.C.amber;
        ctx.font = `800 12px ${MONO}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("NO SIGNAL", w / 2, h / 2);
      }
      ctx.strokeStyle = Q.rgba(Q.C.amber, 0.45);
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
    });
  };
})();
