"use strict";

const coin = cents => fmt(Math.abs(cents) / 100);
const signed = cents => (cents < 0 ? "−" : "+") + coin(cents);
const percent = value => (value < 0 ? "−" : "+") + Math.abs(value).toFixed(Math.abs(value) < 10 ? 2 : 1) + "%";
let shownPnl = null, pnlTarget = 0, pnlFrame = 0, lastSide = null;

function tweenPnl(target, stake) {
  pnlTarget = target;
  if (shownPnl === null) shownPnl = target;
  cancelAnimationFrame(pnlFrame);
  const from = shownPnl, start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / 450);
    shownPnl = from + (pnlTarget - from) * (1 - (1 - t) ** 3);
    el("pos-pnl").textContent = signed(Math.round(shownPnl));
    if (t < 1) pnlFrame = requestAnimationFrame(step);
  };
  pnlFrame = requestAnimationFrame(step);
  el("pos-pct").textContent = percent(stake ? (target * 100) / stake : 0);
}

function dangerOf(data) {
  const {side, entry_cents: entry, liquidation_cents: liq, mark_cents: mark} = data;
  const wall = liq ?? (side === "up" ? 100 : 1000000);
  const span = side === "up" ? entry - wall : wall - entry;
  const adverse = side === "up" ? entry - mark : mark - entry;
  return span > 0 ? Math.max(0, Math.min(1, adverse / span)) : 0;
}

function renderPosition(data) {
  const card = el("pos-card");
  const busted = data.refill_in !== null;
  const state = busted ? "dead" : data.side === "flat" ? "flat" : data.side === "up" ? "long" : "short";
  if (lastSide && lastSide !== "flat" && lastSide !== "dead" && state === "dead") {
    card.classList.remove("boom");
    void card.offsetWidth;
    card.classList.add("boom");
    setTimeout(() => card.classList.remove("boom"), 2600);
  }
  lastSide = state;
  card.dataset.state = state;
  el("refill").hidden = !busted;
  if (busted) {
    const seconds = data.refill_in;
    el("cooldown").textContent = seconds
      ? "Liquidated · next slug in " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
      : "Your next slug is ready.";
    el("cool-fill").style.width = (100 - (seconds / 300) * 100).toFixed(1) + "%";
    shownPnl = null;
  }
  el("side").textContent = data.side === "flat" ? "Flat" : sideNames[data.side] + " · " + data.leverage + "×";
  el("close").hidden = data.side === "flat";
  if (data.side === "flat") {
    shownPnl = null;
    el("active-liq").textContent = "";
    return;
  }
  const balance = Math.round(data.piss_coin * 100);
  const stake = data.stake_cents ?? balance;
  const pnl = balance - stake;
  tweenPnl(pnl, stake);
  const tone = pnl > 0 ? "win" : pnl < 0 ? "lose" : "even";
  card.dataset.tone = tone;
  el("pos-entry").textContent = fmt(data.entry_cents / 100);
  el("pos-now").textContent = fmt(data.mark_cents / 100);
  const move = Math.sign(data.mark_cents - data.entry_cents);
  el("pos-now").dataset.dir = move > 0 ? "up" : move < 0 ? "down" : "";
  el("pos-now").dataset.good = move === 0 ? "" : String((move > 0) === (data.side === "up"));
  el("active-liq").textContent = liquidation(data.liquidation_cents);
  const liq = data.liquidation_cents;
  el("pos-dist").textContent = liq == null
    ? "Can't be liquidated"
    : (Math.abs(data.mark_cents - liq) * 100 / data.mark_cents).toFixed(1) + "% away";
  const danger = dangerOf(data);
  el("danger-fill").style.width = Math.max(3, danger * 100).toFixed(1) + "%";
  const level = danger >= 0.85 ? "rekt" : danger >= 0.6 ? "danger" : danger >= 0.3 ? "careful" : "safe";
  card.dataset.danger = level;
  el("danger-label").textContent = {safe: "Safe", careful: "Careful", danger: "Danger", rekt: "About to get rekt"}[level];
  el("close").textContent = "Cash out " + signed(pnl);
}

function renderStakes(data, lev) {
  const busted = data.refill_in !== null;
  const balance = Math.round(data.piss_coin * 100);
  el("risk").textContent = busted
    ? "Wait for your next slug"
    : "Risking all " + coin(balance) + " PISS COIN · " + lev + "× = " + coin(balance * lev) + " exposure";
  for (const side of ["up", "down"]) {
    const quote = busted ? null : data.quotes_cents[side][lev - 1];
    const move = side === "up" ? "+1%" : "−1%";
    el(side + "-gain").textContent = busted ? "—" : move + " → +" + lev + "% · " + signed(Math.round(balance * lev / 100));
    if (busted) el(side + "-loss").textContent = "—";
    else if (quote == null) el(side + "-loss").textContent = "No liquidation in range";
    else el(side + "-loss").textContent = percent(((quote - data.mark_cents) * 100) / data.mark_cents) + " → LIQUIDATED";
  }
}

function drawCandles(data, lev) {
  const canvas = el("candles");
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const css = getComputedStyle(document.documentElement);
  const green = css.getPropertyValue("--green").trim() || "#b7fa4d";
  const red = css.getPropertyValue("--red").trim() || "#ff6055";
  const theme = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const gridInk = theme("--chart-grid", "#2b2c2a"), axisInk = theme("--chart-axis", "#8d8e86");
  const ink = theme("--chart-ink", "#f4f1e6"), labelFill = theme("--chart-label", "rgba(12,13,13,0.85)");
  const tagFill = theme("--chart-tag", "#20211f"), font = theme("--chart-font", "'IBM Plex Mono', 'Courier New', monospace");
  const mark = data.mark_cents;
  const candles = (data.candles || []).slice(-24);
  const busted = data.refill_in !== null;
  const lines = [];
  if (data.side !== "flat") {
    lines.push({price: data.entry_cents, label: "ENTRY", kind: "entry"});
    if (data.liquidation_cents != null)
      lines.push({price: data.liquidation_cents, label: "LIQUIDATION", kind: "liq", below: data.side === "up"});
  } else if (!busted) {
    const up = data.quotes_cents.up[lev - 1], down = data.quotes_cents.down[lev - 1];
    if (up != null) lines.push({price: up, label: "LONG " + lev + "× DIES", kind: "ghost-long", below: true});
    if (down != null) lines.push({price: down, label: "SHORT " + lev + "× DIES", kind: "ghost-short", below: false});
  }
  let lo = mark, hi = mark;
  for (const c of candles.slice(-12)) {
    lo = Math.min(lo, c.open, c.close);
    hi = Math.max(hi, c.open, c.close);
  }
  for (const line of lines) {
    if (Math.abs(line.price - mark) / mark <= 0.35) {
      lo = Math.min(lo, line.price);
      hi = Math.max(hi, line.price);
    }
  }
  const pad = Math.max((hi - lo) * 0.12, mark * 0.004);
  lo -= pad;
  hi += pad;
  const left = 6, right = w - 64, top = 10, bottom = h - 12;
  const y = price => top + ((hi - price) / (hi - lo)) * (bottom - top);
  const clampY = price => Math.max(top + 7, Math.min(bottom - 7, y(price)));
  g.font = "700 10px " + font;
  g.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const p = lo + ((hi - lo) * i) / 4;
    g.fillStyle = gridInk;
    g.fillRect(left, Math.round(y(p)), right - left, 1);
    g.fillStyle = axisInk;
    g.fillText((p / 100).toFixed(2), right + 6, y(p));
  }
  for (const line of lines) {
    if (line.kind !== "liq" && !line.kind.startsWith("ghost")) continue;
    const yy = y(line.price);
    const zoneTop = line.below ? Math.max(top, yy) : top;
    const zoneBottom = line.below ? bottom : Math.min(bottom, yy);
    if (zoneBottom <= zoneTop) continue;
    g.save();
    g.beginPath();
    g.rect(left, zoneTop, right - left, zoneBottom - zoneTop);
    g.clip();
    g.fillStyle = line.kind === "liq" ? "rgba(255,40,40,0.16)" : "rgba(255,80,70,0.06)";
    g.fillRect(left, zoneTop, right - left, zoneBottom - zoneTop);
    g.strokeStyle = line.kind === "liq" ? "rgba(255,60,50,0.28)" : "rgba(255,90,80,0.1)";
    g.lineWidth = 6;
    for (let x = left - h; x < right + h; x += 16) {
      g.beginPath();
      g.moveTo(x, zoneBottom);
      g.lineTo(x + (zoneBottom - zoneTop), zoneTop);
      g.stroke();
    }
    g.restore();
  }
  g.save();
  g.beginPath();
  g.rect(left, top, right - left, bottom - top);
  g.clip();
  const slots = Math.max(24, candles.length);
  const step = (right - left - 10) / slots;
  candles.forEach((c, i) => {
    const x = left + 4 + (slots - candles.length + i) * step + step / 2;
    const color = c.close >= c.open ? green : red;
    g.fillStyle = color;
    g.fillRect(Math.round(x), y(c.high), 1, Math.max(1, y(c.low) - y(c.high)));
    const t = y(Math.max(c.open, c.close)), b = y(Math.min(c.open, c.close));
    g.fillRect(Math.round(x - step * 0.32), t, Math.max(2, Math.round(step * 0.64)), Math.max(2, b - t));
  });
  g.restore();
  const tag = (yy, text, fill, ink) => {
    const tw = g.measureText(text).width + 10;
    g.fillStyle = fill;
    g.fillRect(right + 1, yy - 8, Math.max(tw, w - right - 1), 16);
    g.fillStyle = ink;
    g.fillText(text, right + 5, yy);
  };
  for (const line of lines) {
    const inside = line.price >= lo && line.price <= hi;
    const yy = clampY(line.price);
    const liq = line.kind === "liq", entry = line.kind === "entry";
    const color = liq ? red : entry ? ink : line.kind === "ghost-long" ? green : red;
    g.strokeStyle = color;
    g.lineWidth = liq ? 2.5 : 1.25;
    g.setLineDash(liq ? [] : entry ? [6, 4] : [3, 4]);
    g.globalAlpha = line.kind.startsWith("ghost") ? 0.75 : 1;
    if (inside) {
      if (liq) {
        g.shadowColor = red;
        g.shadowBlur = 10;
      }
      g.beginPath();
      g.moveTo(left, yy);
      g.lineTo(right, yy);
      g.stroke();
      g.shadowBlur = 0;
    }
    g.setLineDash([]);
    const price = (line.price / 100).toFixed(2);
    const away = percent(((line.price - mark) * 100) / mark);
    const text = (inside ? "" : line.below ? "↓ " : "↑ ") + line.label + " " + price + (inside ? "" : " (" + away + ")");
    g.font = (liq ? "800 11px " : "700 10px ") + font;
    const tw = g.measureText(text).width;
    const ly = Math.max(top + 7, Math.min(bottom - 7, yy + (line.below ? -9 : 9)));
    g.fillStyle = labelFill;
    g.fillRect(left + 2, ly - 7, tw + 8, 14);
    g.fillStyle = color;
    g.fillText(text, left + 6, ly);
    g.globalAlpha = 1;
    tag(yy, price, liq ? red : tagFill, liq ? "#1a0606" : color);
  }
  g.font = "700 10px " + font;
  const my = y(mark);
  g.strokeStyle = ink;
  g.globalAlpha = 0.55;
  g.setLineDash([1, 3]);
  g.beginPath();
  g.moveTo(left, my);
  g.lineTo(right, my);
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha = 1;
  const last = candles[candles.length - 1];
  const up = !last || last.close >= last.open;
  tag(my, (mark / 100).toFixed(2), up ? green : red, "#0c0d0d");
  if (!candles.length) {
    g.fillStyle = axisInk;
    g.fillText("Waiting for the first candle…", left + 8, top + 14);
  }
  el("chart-mark").textContent = fmt(mark / 100);
}
