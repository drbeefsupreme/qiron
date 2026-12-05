"use strict";
const el = (id) => document.getElementById(id);
const view = document.body.dataset.view;
const fmt = (value) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
let busy = false,
  held = false,
  version = 0;
async function api(path, payload) {
  const response = await fetch(
    "/api/" + path,
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Qiron": "1" },
          body: JSON.stringify(payload),
        }
      : {},
  );
  if (!response.ok)
    throw new Error((await response.text()).slice(0, 100) || "Request failed (" + response.status + ").");
  return response.json();
}
function signal(online) {
  document.body.classList.toggle("online", online);
  el("signal").textContent = online ? "LIVE FEED" : "RECONNECTING";
}
let latestAccount, leverageEdit, queuedResize;
let resizing = false;
const sideNames = { flat: "Flat", up: "Long", down: "Short" };

function liquidation(cents) {
  return cents == null ? "Outside range" : fmt(cents / 100);
}

function showQuotes() {
  const lev = Number(el("leverage").value);
  el("multiplier").value = lev + "×";
  el("leverage").style.setProperty("--fill", ((lev - 1) * 100 / 49) + "%");
  if (!latestAccount) return;
  for (const side of ["up", "down"]) {
    const quote = latestAccount.quotes_cents[side][lev - 1];
    el(side + "-liq").textContent = latestAccount.refill_in === null ? liquidation(quote) : "—";
  }
  renderStakes(latestAccount, lev);
  drawCandles(latestAccount, lev);
}

let renaming = false, lastRekt = null, rektQueue = [], rektShowing = false, marketEpoch = null, resetTimer = 0;
function nameGate(data) {
  const gate = el("name-gate"), open = data.name == null || renaming;
  if (open && gate.hidden) {
    const input = el("trader-name");
    input.value = data.name || localStorage.getItem("qyron-name") || "";
    el("name-title").textContent = data.name ? "Rename your trader" : "Pick your trader name";
    gate.hidden = false;
    input.focus();
  } else if (!open) gate.hidden = true;
  el("trader").textContent = data.name || "—";
}
function renderBoard(data) {
  const list = el("leaderboard");
  const rows = (data.leaderboard || []).map((row, i) => {
    const item = document.createElement("li"), who = document.createElement("span"), coin = document.createElement("span");
    who.textContent = (i + 1) + ". " + row.name;
    coin.textContent = fmt(row.balance_cents / 100);
    item.classList.toggle("me", row.name === data.name);
    item.append(who, coin);
    return item;
  });
  if (!rows.length) {
    const empty = document.createElement("li");
    empty.textContent = "No traders yet";
    rows.push(empty);
  }
  const signature = rows.map(row => row.className + row.textContent).join("|");
  if (list.dataset.signature !== signature) {
    list.dataset.signature = signature;
    list.replaceChildren(...rows);
  }
}
function showRekt() {
  if (rektShowing || !rektQueue.length) return;
  const event = rektQueue.shift();
  rektShowing = true;
  el("rekt-name").textContent = event.name + " " + event.verdict;
  el("rekt-detail").textContent = (event.side === "up" ? "Long " : "Short ") + event.leverage + "× · −" +
    fmt(event.lost_cents / 100) + " PISS COIN";
  const toast = el("rekt-toast");
  toast.hidden = false;
  setTimeout(() => {
    toast.hidden = true;
    rektShowing = false;
    showRekt();
  }, 3500);
}
function queueRekt(events) {
  const newest = events.reduce((max, event) => Math.max(max, event.seq), 0);
  if (lastRekt !== null) {
    for (const event of [...events].reverse()) if (event.seq > lastRekt) rektQueue.push(event);
    rektQueue = rektQueue.slice(-4);
  } else {
    rektQueue = events.filter(event => event.age_ms < 4000).reverse();
  }
  lastRekt = Math.max(lastRekt ?? 0, newest);
  showRekt();
}

function noticeReset(epoch) {
  if (marketEpoch !== null && epoch !== marketEpoch) {
    rektQueue = [];
    el("receipt").textContent = "";
    el("error").textContent = "";
    el("reset-toast").hidden = false;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { el("reset-toast").hidden = true; }, 6000);
  }
  marketEpoch = epoch;
}

function account(data) {
  latestAccount = data;
  noticeReset(data.market_epoch);
  nameGate(data);
  renderBoard(data);
  queueRekt(data.liquidations || []);
  if (!resizing && !leverageEdit && data.side !== "flat") {
    el("leverage").value = data.leverage;
  }
  showQuotes();
  const busted = data.refill_in !== null;
  el("balance").textContent = fmt(data.piss_coin);
  el("blood-price").textContent = fmt(data.mark_cents / 100);
  drawPnl(data);
  const unnamed = data.name == null;
  el("leverage").disabled = unnamed || busted || (busy && !resizing);
  if (busted) el("receipt").textContent = "";
  renderPosition(data);
  el("close").disabled = busy || resizing;
  for (const side of ["up", "down"]) {
    el(side).disabled = unnamed || busy || resizing || busted || data.side === side;
    el(side).setAttribute("aria-pressed", String(data.side === side));
  }
}
function stage(data) {
  el("mark").textContent = fmt(data.mark);
  if (view === "stage") {
    renderStage(data);
    return;
  }
  held = data.held;
  el("hold").textContent = held ? "Resume drift" : "Hold drift";
  el("hold").disabled = false;
  el("marketmeta").textContent =
    (held ? "Drift held" : "Random drift on") +
    " · Open interest in PISS COIN · Long " + fmt((data.long_oi_cents ?? 0) / 100) +
    " / Short " + fmt((data.short_oi_cents ?? 0) / 100);
}

async function refresh() {
  const seq = ++version;
  try {
    const data = await api(view === "audience" ? "me" : "stage");
    const hardware = view === "operator" ? await api("panel") : null;
    if (seq !== version) return;
    if (hardware) {
      previewMarket = data;
      if (!writeTask) renderBooth(hardware);
    }
    (view === "audience" ? account : stage)(data);
    signal(true);
  } catch {
    if (seq === version) signal(false);
  }
}
async function command(payload, message, path = view === "audience" ? "trade" : "operator") {
  if (busy) return;
  busy = true;
  ++version;
  if (view === "audience" && latestAccount) account(latestAccount);
  el("error").textContent = "";
  try {
    await api(path, payload);
    el("receipt").textContent = message;
    return true;
  } catch (e) {
    el("error").textContent = e.message + " Check the feed and try again.";
  } finally {
    busy = false;
    await refresh();
  }
}
if (view === "audience") {
  const slider = el("leverage");
  slider.oninput = () => {
    leverageEdit ??= latestAccount;
    showQuotes();
  };
  slider.onchange = async () => {
    const position = leverageEdit ?? latestAccount;
    leverageEdit = null;
    if (!position?.position_id) return;
    queuedResize = {position_id: position.position_id, leverage: Number(slider.value)};
    if (resizing) return;
    resizing = true;
    try {
      while (queuedResize) {
        const change = queuedResize;
        queuedResize = null;
        if (!await command(change, "Leverage changed to " + change.leverage + "×.", "leverage")) {
          queuedResize = null;
        }
      }
    } finally {
      resizing = false;
      account(latestAccount);
    }
  };
  el("rename").onclick = () => {
    renaming = true;
    if (latestAccount) nameGate(latestAccount);
  };
  el("name-gate").onsubmit = async (e) => {
    e.preventDefault();
    const name = el("trader-name").value;
    el("name-save").disabled = true;
    el("name-error").textContent = "";
    try {
      const data = await api("name", {name});
      localStorage.setItem("qyron-name", data.name);
      renaming = false;
      ++version;
      account(data);
    } catch (error) {
      el("name-error").textContent = error.message;
    } finally {
      el("name-save").disabled = false;
    }
  };
  el("pnl-run").onchange = () => { if (latestAccount) drawPnl(latestAccount); };
  new ResizeObserver(() => { if (latestAccount) drawCandles(latestAccount, Number(slider.value)); }).observe(el("candles"));
  for (const side of ["up", "down", "flat"]) {
    el(side === "flat" ? "close" : side).onclick = () =>
      command(
        { side, leverage: Number(el("leverage").value) },
        side === "flat"
          ? "Position closed."
          : sideNames[side] + " opened.",
      );
  }
}
if (view === "operator") {
  document
    .querySelectorAll("[data-nudge]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          command({ nudge: Number(b.dataset.nudge) }, "Mark adjusted.")),
    );
  el("hold").onclick = () =>
    command({ hold: !held }, held ? "Drift resumed." : "Drift held.");
  initBooth();
  el("setmark").onsubmit = (e) => {
    e.preventDefault();
    command({ mark: Number(el("price").value) }, "Mark set.");
  };
}
async function poll() {
  if (!document.hidden && !busy) await refresh();
  setTimeout(poll, 1500);
}
poll();
