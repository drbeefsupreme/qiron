import os
import re
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from show import show, sign_in

shots = os.getenv("SHOTS")


def shot(page, name, **options):
    if shots:
        page.screenshot(path=str(Path(shots) / name), **options)


with show() as (url, password, panel), sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    booth = browser.new_context(base_url=url, http_credentials={"username": "beef", "password": password},
                                viewport={"width": 1400, "height": 1000})
    headers = {"x-qiron": "1"}

    def operator(data):
        response = booth.request.post("/api/operator", headers=headers, data=data)
        assert response.ok, response.text()
        return response

    def take():
        until = time.monotonic() + 10
        while not booth.request.get("/api/panel").json()["ready"]:
            assert time.monotonic() < until
            time.sleep(0.05)
        operator({"take": booth.request.get("/api/panel").json()["revision"]})

    def wait_frame(start, method, payload):
        with panel.changed:
            assert panel.changed.wait_for(lambda: (method, payload) in panel.frames[start:], timeout=10), payload

    operator({"hold": True})
    operator({"mark": 100})
    operator({"preset": "blood"})
    operator({"widgets": ["chart", "price", "interest", "leader", "rekt"]})
    take()

    terminal = booth.new_page()
    terminal.goto(url + "/terminal?boot=0")
    stage = browser.new_page(viewport={"width": 900, "height": 1000})
    stage.goto(url + "/stage")

    phones = {}
    for name in ["Alice", "Bob"]:
        phone = browser.new_context(base_url=url, viewport={"width": 390, "height": 844}, is_mobile=True).new_page()
        phone.goto(url)
        sign_in(phone, name)
        phones[name] = phone
    alice, bob = phones["Alice"], phones["Bob"]
    alice.locator("#leverage").press("End")
    alice.locator("#up").click()
    expect(alice.locator("#side")).to_have_text("Long · 50×")
    bob.locator("#leverage").fill("2")
    bob.locator("#down").click()
    expect(bob.locator("#side")).to_have_text("Short · 2×")

    operator({"mark": 97})
    expect(bob.locator("#rekt-name")).to_have_text("Alice GOT WRECKED")
    expect(alice.locator("#cooldown")).to_contain_text("Liquidated")
    expect(stage.locator("#stage-rekt b")).to_have_text("Alice GOT WRECKED")
    expect(terminal.locator("#trades .tr.rekt")).to_have_count(1)
    expect(bob.locator("#leaderboard li")).to_have_text(["1. Bob53,000.00", "2. Alice0.00"])
    terminal.wait_for_timeout(4000)
    terminal.evaluate("""() => {
      window.rektAdds = 0;
      new MutationObserver(records => {
        for (const record of records) {
          if (record.type === "attributes" && record.target.matches(".ev.rekt")) window.rektAdds++;
          for (const node of record.addedNodes)
            if (node.nodeType === 1 && (node.matches(".rekt, .k-rekt") || node.querySelector(".rekt, .k-rekt"))) window.rektAdds++;
        }
      }).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ["class"]});
    }""")

    page = booth.new_page()
    page.goto(url + "/operator")
    expect(page.get_by_role("button", name="Hold 2 s to reset trading")).to_be_visible()
    button = page.locator("#reset-trading")
    button.scroll_into_view_if_needed()
    expect(page.locator("#reset-forget-names")).not_to_be_checked()
    shot(page, "reset-booth-control.png", full_page=False)

    def untouched():
        page.wait_for_timeout(2600)
        expect(page.locator("#reset-status")).to_have_text("")
        assert len(booth.request.get("/api/stage").json()["liquidations"]) == 1

    button.click()
    button.dblclick()
    button.focus()
    page.keyboard.press("Enter")
    page.keyboard.press(" ")
    page.keyboard.press("Alt+Enter")
    untouched()

    box = button.bounding_box()
    page.mouse.move(box["x"] + 30, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.wait_for_timeout(1000)
    expect(page.locator("#reset-label")).to_contain_text("Keep holding")
    page.mouse.move(box["x"] + 30, box["y"] + box["height"] + 400)
    page.mouse.up()
    expect(page.locator("#reset-label")).to_have_text("Hold 2 s to reset trading")
    untouched()

    page.mouse.move(box["x"] + 30, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.wait_for_timeout(1100)
    shot(page, "reset-hold.png")
    start = len(panel.frames)
    page.wait_for_timeout(1300)
    page.mouse.up()
    status = page.locator("#reset-status")
    expect(status).to_contain_text("Trading reset · 2 seats back to 50,000 PISS COIN")
    message = status.text_content()
    found = re.search(r"Backup saved as (show\.etf\.before-reset-\d{8}-\d{6}) in (.+)\.$", message)
    assert found, message
    backup = Path(found.group(2)) / found.group(1)
    assert backup.stat().st_size > 0
    shot(page, "reset-done.png")

    for phone in phones.values():
        expect(phone.locator("#reset-toast")).to_be_visible()
        expect(phone.locator("#balance")).to_have_text("50,000.00")
        expect(phone.locator("#side")).to_have_text("Flat")
        expect(phone.locator("#refill")).to_be_hidden()
        expect(phone.locator("#up")).to_be_enabled()
        expect(phone.locator("#leaderboard li")).to_have_text(["1. Alice50,000.00", "2. Bob50,000.00"])
        expect(phone.locator("#pnl-run option")).to_have_count(2)
    shot(alice, "reset-phone-toast.png")
    expect(stage.locator("#stage-rekt b")).to_have_text("No liquidations yet")
    expect(stage.locator("#stage-leaders b")).to_have_text("1. Alice · 50,000.00   2. Bob · 50,000.00")
    expect(terminal.locator("#t-leaders li")).to_have_text(["1 Alice¤50.0K", "2 Bob¤50.0K"])
    expect(page.locator("#marketmeta")).to_contain_text("Long 0.00 / Short 0.00")
    wait_frame(start, 52, bytes([0]))
    assert booth.request.get("/api/stage").json()["mark_cents"] == 9700

    bob.reload()
    late = browser.new_context(base_url=url, viewport={"width": 390, "height": 844}).new_page()
    late.goto(url)
    sign_in(late, "Latecomer")
    late.wait_for_timeout(3000)
    for screen in (bob, late):
        expect(screen.locator("#rekt-toast")).to_be_hidden()
        expect(screen.locator("#reset-toast")).to_be_hidden()
    assert terminal.evaluate("window.rektAdds") == 0
    expect(terminal.locator("#event .ev.rekt:not(.out)")).to_have_count(0)

    assert booth.request.post("/api/operator", headers=headers,
                              data={"reset_trading": {"forget_names": False}}).status == 422
    assert booth.request.post("/api/operator", headers=headers,
                              data={"reset_trading": {"confirm": "reset", "forget_names": False}}).status == 422
    assert alice.request.post(url + "/api/operator", headers=headers,
                              data={"reset_trading": {"confirm": "RESET", "forget_names": False}}).status == 401

    bob.locator("#leverage").press("End")
    bob.locator("#up").click()
    operator({"mark": 90})
    expect(alice.locator("#rekt-name")).to_have_text(re.compile("^Bob "))
    expect(terminal.locator("#event .ev.rekt:not(.out) h2")).to_contain_text("Bob ")
    assert terminal.evaluate("window.rektAdds") > 0

    page.locator("#reset-forget-names").check()
    button.focus()
    page.keyboard.down(" ")
    page.wait_for_timeout(2400)
    page.keyboard.up(" ")
    expect(status).to_contain_text("names forgotten")
    expect(page.locator("#reset-forget-names")).not_to_be_checked()
    for phone in (alice, late):
        expect(phone.locator("#name-gate")).to_be_visible()
        expect(phone.locator("#balance")).to_have_text("50,000.00")
    expect(stage.locator("#stage-leaders b")).to_have_text("No traders yet")
    expect(terminal.locator("#t-leaders")).to_contain_text("NO NAMED TRADERS YET")
    sign_in(alice, "Alice")
    expect(alice.locator("#leaderboard li")).to_have_text(["1. Alice50,000.00"])
    browser.close()
    print("Booth reset flattened two phones after a liquidation, kept names, saved a backup and replayed no alerts; the name wipe sent phones back to the prompt.")
