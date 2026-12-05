import json
import os
import re
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from show import show, sign_in

shots = os.getenv("SHOTS")
phone_size = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 3, "is_mobile": True, "has_touch": True}


def shot(page, name, **options):
    if shots:
        page.screenshot(path=str(Path(shots) / name), **options)


def watch(page):
    problems = []
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: problems.append(str(e)))
    return problems


def measure(page, seconds):
    cdp = page.context.new_cdp_session(page)
    cdp.send("Performance.enable")
    metric = lambda: {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    before = metric()
    frames = page.evaluate("""s => new Promise(done => {
        let n = 0, worst = 0, last = performance.now();
        const end = last + s * 1000;
        const step = now => { n++; worst = Math.max(worst, now - last); last = now; if (now < end) requestAnimationFrame(step); else done({n, worst}); };
        requestAnimationFrame(step);
    })""", seconds)
    after = metric()
    stats = page.evaluate("({fps: Q.fps, frameMs: Q.frameMs, quality: Q.quality, target: Q.targetFps})")
    cpu = (after["TaskDuration"] - before["TaskDuration"]) / (after["Timestamp"] - before["Timestamp"])
    return {"cpu": round(cpu, 3), "raf": frames["n"] / seconds, "worst_raf_ms": round(frames["worst"], 1), **{k: round(v, 2) for k, v in stats.items()}}


with show() as (url, password, panel), sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    booth = pw.request.new_context(base_url=url, http_credentials={"username": "beef", "password": password})
    headers = {"x-qiron": "1"}

    def operator(data):
        response = booth.post("/api/operator", headers=headers, data=data)
        assert response.ok, response.text()

    operator({"hold": True})
    operator({"mark": 100})

    context = browser.new_context(**phone_size)
    phone = context.new_page()
    problems = watch(phone)
    phone.goto(url)
    sign_in(phone, "Neo")
    switch = phone.locator("main > *:last-child")
    expect(switch).to_have_text("Advanced ▸Ω omniterminal view")
    assert switch.bounding_box()["height"] >= 44
    switch.scroll_into_view_if_needed()
    switch.tap()
    expect(phone).to_have_url(url + "/advanced")
    expect(phone.locator("#boot")).to_be_visible()
    phone.locator("#boot").tap()
    expect(phone.locator("#boot")).to_be_hidden()
    expect(phone.locator("#name-gate")).to_be_hidden()
    expect(phone.locator("#trader")).to_have_text("Neo")
    expect(phone.locator("#blood-price")).to_have_text("100.00")
    expect(phone.locator("#signal")).to_have_text("LIVE FEED")
    expect(phone.locator("#pos-card")).to_have_attribute("data-state", "flat")
    for target in ["#rename", "#up", "#down", "#pnl-run", "#leverage", ".mode-switch"]:
        box = phone.locator(target).bounding_box()
        assert box["height"] >= 44 and box["width"] >= 44, (target, box)
    phone.wait_for_timeout(1200)
    shot(phone, "advanced-flat.png")
    shot(phone, "advanced-flat-full.png", full_page=True)

    phone.locator("#rename").tap()
    expect(phone.locator("#name-gate")).to_be_visible()
    expect(phone.locator("#trader-name")).to_have_value("Neo")
    phone.locator("#trader-name").fill("Neo Prime")
    phone.locator("#name-save").tap()
    expect(phone.locator("#trader")).to_have_text("Neo Prime")

    phone.locator("#leverage").fill("10")
    expect(phone.locator("#multiplier")).to_have_text("10×")
    expect(phone.locator("#up-liq")).to_have_text("90.00")
    phone.locator("#up").tap()
    expect(phone.locator("#side")).to_have_text("Long · 10×")
    expect(phone.locator("#up")).to_have_attribute("aria-pressed", "true")
    operator({"mark": 103})
    expect(phone.locator("#pos-pnl")).to_have_text("+15,000.00")
    expect(phone.locator("#pos-pct")).to_have_text("+30.0%")
    expect(phone.locator("#danger-label")).to_have_text("Safe")
    phone.locator("#pos-card").scroll_into_view_if_needed()
    phone.evaluate("scrollTo(0, 0)")
    phone.wait_for_timeout(800)
    shot(phone, "advanced-long-profit.png")
    phone.locator("#close").tap()
    expect(phone.locator("#side")).to_have_text("Flat")
    expect(phone.locator("#balance")).to_have_text("65,000.00")

    phone.locator("#leverage").fill("20")
    phone.locator("#down").tap()
    expect(phone.locator("#side")).to_have_text("Short · 20×")
    operator({"mark": 107.5})
    expect(phone.locator("#danger-label")).to_have_text("About to get rekt")
    expect(phone.locator("body")).to_have_attribute("data-mode", "margin")
    phone.locator(".a-pos").scroll_into_view_if_needed()
    phone.wait_for_timeout(800)
    shot(phone, "advanced-short-near-liquidation.png")

    rival_context = browser.new_context(**phone_size)
    rival = rival_context.new_page()
    rival.goto(url + "/advanced?boot=0")
    sign_in(rival, "Trinity")
    rival.locator("#leverage").fill("50")
    rival.locator("#up").tap()
    expect(rival.locator("#side")).to_have_text("Long · 50×")

    operator({"mark": 109})
    expect(phone.locator("#pos-card")).to_have_attribute("data-state", "dead")
    expect(phone.locator("#event .ev:not(.out) h2")).to_have_text("LIQUIDATED")
    expect(phone.locator("#cooldown")).to_contain_text(re.compile(r"Liquidated · next slug in (1:00|0:[0-5]\d)"))
    expect(phone.locator("#up")).to_be_disabled()
    expect(phone.locator("#leverage")).to_be_disabled()
    phone.evaluate("scrollTo(0, 0)")
    phone.wait_for_timeout(500)
    shot(phone, "advanced-liquidated.png")

    operator({"mark": 97})
    expect(phone.locator("#rekt-name")).to_contain_text("Trinity", timeout=12000)
    expect(phone.locator("#rekt-toast")).to_be_visible()
    expect(phone.locator("#rekt-detail")).to_have_text("Long 50× · −50,000.00 PISS COIN")
    phone.wait_for_timeout(300)
    shot(phone, "advanced-rekt-toast.png")
    expect(phone.locator("#leaderboard li.me")).to_contain_text("Neo Prime")
    expect(phone.locator("#pnl-chart path[data-slug]")).to_have_count(1)

    operator({"reset_trading": {"confirm": "RESET", "forget_names": False}})
    expect(phone.locator("#reset-toast")).to_be_visible()
    expect(phone.locator("#pos-card")).to_have_attribute("data-state", "flat")
    expect(phone.locator("#balance")).to_have_text("50,000.00")
    expect(phone.locator("#up")).to_be_enabled()
    expect(phone.locator("body")).to_have_attribute("data-mode", "normal")
    shot(phone, "advanced-reset-toast.png")

    phone.locator(".mode-switch").tap()
    expect(phone).to_have_url(url + "/")
    expect(phone.locator("#trader")).to_have_text("Neo Prime")
    assert problems == [], problems
    rival_context.close()
    context.close()

    landscape = browser.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=3, is_mobile=True, has_touch=True)
    wide = landscape.new_page()
    problems = watch(wide)
    wide.goto(url + "/advanced?boot=0")
    sign_in(wide, "Morpheus")
    wide.wait_for_timeout(1000)
    hero, order = wide.locator(".a-hero").bounding_box(), wide.locator(".a-pos").bounding_box()
    assert order["x"] > hero["x"] + hero["width"] - 1, (hero, order)
    shot(wide, "advanced-landscape.png")
    assert problems == [], problems
    landscape.close()

    perf_context = browser.new_context(**phone_size)
    perf = perf_context.new_page()
    perf.goto(url + "/advanced?boot=0")
    sign_in(perf, "Perf")
    perf.wait_for_timeout(2500)
    numbers = measure(perf, 6)
    assert perf.evaluate("Q.targetFps") == 30
    assert numbers["fps"] <= 33, numbers
    assert numbers["frameMs"] < 16, numbers
    perf.evaluate("scrollTo(0, document.body.scrollHeight)")
    perf.wait_for_timeout(1500)
    scrolled = measure(perf, 4)
    numbers = {"top": numbers, "scrolled_to_bottom": scrolled}
    print("PERF " + json.dumps(numbers))
    if shots:
        (Path(shots) / "advanced-perf.json").write_text(json.dumps(numbers, indent=2))
    perf_context.close()

    calm = browser.new_context(**phone_size, reduced_motion="reduce")
    still = calm.new_page()
    problems = watch(still)
    still.goto(url + "/advanced")
    expect(still.locator("#boot")).to_be_hidden()
    sign_in(still, "Calm")
    assert still.evaluate("Q.targetFps") == 2
    still.wait_for_timeout(1500)
    assert still.evaluate("Q.fps") < 4
    assert problems == [], problems
    calm.close()

    plain = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl", "--disable-3d-apis"])
    flat = plain.new_context(**phone_size).new_page()
    problems = watch(flat)
    flat.goto(url + "/advanced?boot=0")
    sign_in(flat, "NoGL")
    flat.wait_for_timeout(1200)
    assert flat.evaluate("!document.createElement('canvas').getContext('webgl')")
    lit = flat.evaluate("""() => {
        const c = document.getElementById('c-torus');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
        return n;
    }""")
    assert lit > 200, lit
    flat.locator("#up").tap()
    expect(flat.locator("#side")).to_have_text("Long · 1×")
    shot(flat, "advanced-no-webgl.png")
    assert problems == [], problems
    plain.close()

    term = browser.new_context(http_credentials={"username": "beef", "password": password}, viewport={"width": 1920, "height": 1080}).new_page()
    problems = watch(term)
    term.goto(url + "/terminal?boot=0")
    term.wait_for_timeout(2500)
    assert term.evaluate("Q.targetFps") == 60
    term.keyboard.press("2")
    expect(term.locator("#event .ev:not(.out) h2")).to_have_text("MARKET CRASH")
    term.keyboard.press("0")
    term.wait_for_timeout(800)
    shot(term, "advanced-terminal-check.png")
    assert problems == [], problems
    browser.close()
    print("The advanced phone terminal traded, resized, liquidated, toasted and reset like the simple page, on touch, without WebGL and with reduced motion.")
