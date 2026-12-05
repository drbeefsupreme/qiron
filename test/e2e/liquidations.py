import os
import struct
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from show import show, sign_in

shots = os.getenv("SHOTS")


def shot(page, name, **options):
    if shots:
        page.screenshot(path=str(Path(shots) / name), **options)


def leaders_frame(rows):
    body = b"".join(struct.pack("<Q", cents) + bytes([len(name)]) + name.encode() for name, cents in rows)
    return bytes([len(rows)]) + body


def alert(seq, side, leverage, lost, name):
    return struct.pack("<IBBQ", seq, side, leverage, lost) + bytes([len(name)]) + name.encode()


with show() as (url, password, panel), sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    booth = browser.new_context(base_url=url, http_credentials={"username": "beef", "password": password},
                                viewport={"width": 1920, "height": 1080})
    headers = {"x-qiron": "1"}

    def operator(data):
        response = booth.request.post("/api/operator", headers=headers, data=data)
        assert response.ok, response.text()

    def draft():
        return booth.request.get("/api/panel").json()

    def take():
        until = time.monotonic() + 10
        while not draft()["ready"]:
            assert time.monotonic() < until
            time.sleep(0.05)
        operator({"take": draft()["revision"]})

    def frames_since(start, method, field=None):
        return [data for m, data in panel.frames[start:] if m == method and (field is None or data[:1] == bytes([field]))]

    def wait_frame(start, method, payload):
        with panel.changed:
            assert panel.changed.wait_for(lambda: (method, payload) in panel.frames[start:], timeout=10), payload

    operator({"hold": True})
    operator({"mark": 100})
    operator({"preset": "blood"})
    operator({"widgets": ["chart", "price", "interest", "leader", "rekt"]})
    start = len(panel.frames)
    take()
    wait_frame(start, 42, b"")
    assert bytes([51, 0]) in frames_since(start, 41, 51)
    assert bytes([52, 0]) in frames_since(start, 41, 52)

    terminal = booth.new_page()
    terminal.goto(url + "/terminal?boot=0")
    expect(terminal.locator("#t-leaders")).to_contain_text("NO NAMED TRADERS YET")
    expect(terminal.locator("#t-join")).not_to_have_text("")
    stage = browser.new_page(viewport={"width": 900, "height": 1000})
    stage.goto(url + "/stage")
    expect(stage.locator("#stage-leaders")).to_be_visible()
    expect(stage.locator("#stage-rekt")).to_contain_text("No liquidations yet")

    phones = {}
    for name in ["Alice", "Bob", "Crow Daddy"]:
        context = browser.new_context(base_url=url, viewport={"width": 390, "height": 844}, is_mobile=True)
        phone = context.new_page()
        phone.goto(url)
        expect(phone.locator("#name-gate")).to_be_visible()
        expect(phone.locator("#up")).to_be_disabled()
        assert phone.request.post(url + "/api/trade", headers=headers, data={"side": "up", "leverage": 1}).status == 409
        if name == "Alice":
            phone.locator("#trader-name").fill("Alice")
            shot(phone, "liq-name-prompt.png")
        if name == "Bob":
            phone.locator("#trader-name").fill("ALICE")
            phone.get_by_role("button", name="Start trading").click()
            expect(phone.locator("#name-error")).to_have_text("Another trader already took that name.")
            phone.locator("#trader-name").fill("🩸\u0007")
            phone.get_by_role("button", name="Start trading").click()
            expect(phone.locator("#name-error")).to_contain_text("1 to 16")
        sign_in(phone, name)
        phones[name] = phone

    alice, bob, crow = phones["Alice"], phones["Bob"], phones["Crow Daddy"]
    assert alice.evaluate("localStorage.getItem('qyron-name')") == "Alice"
    alice.reload()
    expect(alice.locator("#name-gate")).to_be_hidden()
    expect(alice.locator("#trader")).to_have_text("Alice")
    alice.locator("#rename").click()
    expect(alice.locator("#trader-name")).to_have_value("Alice")
    alice.get_by_role("button", name="Start trading").click()
    expect(alice.locator("#name-gate")).to_be_hidden()

    alice.locator("#leverage").press("End")
    alice.locator("#up").click()
    expect(alice.locator("#side")).to_have_text("Long · 50×")
    bob.locator("#leverage").fill("2")
    bob.locator("#down").click()
    expect(bob.locator("#side")).to_have_text("Short · 2×")

    start = len(panel.frames)
    operator({"mark": 101})
    board = [("Alice", 7_500_000), ("Crow Daddy", 5_000_000), ("Bob", 4_900_000)]
    wait_frame(start, 51, leaders_frame(board))
    for phone in phones.values():
        expect(phone.locator("#leaderboard li")).to_have_text(["1. Alice75,000.00", "2. Crow Daddy50,000.00", "3. Bob49,000.00"])
    expect(alice.locator("#leaderboard li.me")).to_have_text("1. Alice75,000.00")
    expect(terminal.locator("#t-leaders li")).to_have_text(["1 Alice¤75.0K", "2 Crow Daddy¤50.0K", "3 Bob¤49.0K"])
    expect(stage.locator("#stage-leaders b")).to_have_text("1. Alice · 75,000.00   2. Crow Daddy · 50,000.00   3. Bob · 49,000.00")

    crow.locator("#leverage").press("End")
    crow.locator("#up").click()
    expect(crow.locator("#side")).to_have_text("Long · 50×")

    start = len(panel.frames)
    operator({"mark": 97})
    expect(terminal.locator("#event .ev.rekt:not(.out) h2")).to_have_text("Alice GOT WRECKED")
    expect(terminal.locator("#event .ev.rekt:not(.out) p")).to_contain_text("LONG 50× · −¤50,000.00 PISS COIN")
    expect(bob.locator("#rekt-toast")).to_be_visible()
    expect(bob.locator("#rekt-name")).to_have_text("Alice GOT WRECKED")
    expect(bob.locator("#rekt-detail")).to_have_text("Long 50× · −50,000.00 PISS COIN")
    expect(stage.locator("#stage-rekt b")).to_have_text("Crow Daddy IS REKT")
    time.sleep(0.6)
    shot(terminal, "liq-terminal-banner.png")
    shot(stage, "liq-stage.png")
    shot(bob, "liq-phone-toast.png")
    stage.locator("#stage-canvas").screenshot(path=str(Path(shots) / "liq-chyron-twin.png")) if shots else None
    expect(terminal.locator("#event .ev.rekt:not(.out) h2")).to_have_text("Crow Daddy IS REKT", timeout=8000)
    expect(bob.locator("#rekt-name")).to_have_text("Crow Daddy IS REKT", timeout=8000)
    expect(terminal.locator("#trades .tr.rekt")).to_have_count(2)
    expect(terminal.locator("#log .k-rekt")).to_have_count(2)

    alerts = bytes([2]) + alert(1, 1, 50, 5_000_000, "Alice") + alert(2, 1, 50, 5_000_000, "Crow Daddy")
    wait_frame(start, 52, alerts)
    wait_frame(start, 51, leaders_frame([("Bob", 5_300_000), ("Alice", 0), ("Crow Daddy", 0)]))
    expect(alice.locator("#cooldown")).to_contain_text("Liquidated")
    expect(alice.locator("#leaderboard li").first).to_have_text("1. Bob53,000.00")

    late = browser.new_context(base_url=url, viewport={"width": 390, "height": 844}).new_page()
    late.goto(url)
    sign_in(late, "Latecomer")
    late.wait_for_timeout(2000)
    expect(late.locator("#rekt-toast")).to_be_hidden()
    browser.close()
    print("Named seats traded, the leaderboard ranked them on phones, terminal, stage and panel, and two liquidations queued on every screen.")
