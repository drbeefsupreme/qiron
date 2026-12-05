import os
import re

from playwright.sync_api import expect, sync_playwright

from show import show, sign_in


with show() as (url, password, panel), sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    booth = pw.request.new_context(base_url=url, http_credentials={"username": "beef", "password": password})
    headers = {"x-qiron": "1"}

    def mark(value):
        assert booth.post("/api/operator", headers=headers, data={"mark": value}).ok

    assert booth.post("/api/operator", headers=headers, data={"hold": True}).ok
    for path, name in [("/", "Position"), ("/advanced?boot=0", "Advanced")]:
        mark(100)
        context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        phone = context.new_page()
        phone.goto(url + path)
        sign_in(phone, name)
        card = phone.locator("#pos-card")
        expect(card).to_have_attribute("data-state", "flat")
        phone.locator("#leverage").fill("5")
        expect(phone.locator("#up-gain")).to_have_text("+1% → +5% · +2,500.00")
        expect(phone.locator("#up-loss")).to_have_text("−20.0% → LIQUIDATED")
        expect(phone.locator("#down-gain")).to_have_text("−1% → +5% · +2,500.00")
        expect(phone.locator("#down-loss")).to_have_text("+20.0% → LIQUIDATED")
        expect(phone.locator("#up-liq")).to_have_text("80.00")
        expect(phone.locator("#risk")).to_contain_text("Risking all 50,000.00 PISS COIN · 5× = 250,000.00 exposure")
        me = phone.request.get(url + "/api/me").json()
        assert "candles" in me and me["candles"][-1]["close"] == 10000

        phone.locator("#up").click()
        expect(card).to_have_attribute("data-state", "long")
        expect(phone.locator("#side")).to_have_text("Long · 5×")
        mark(104)
        expect(phone.locator("#pos-pnl")).to_have_text("+10,000.00")
        expect(phone.locator("#pos-pct")).to_have_text("+20.0%")
        expect(card).to_have_attribute("data-tone", "win")
        expect(phone.locator("#pos-entry")).to_have_text("100.00")
        expect(phone.locator("#pos-now")).to_have_text("104.00")
        expect(phone.locator("#active-liq")).to_have_text("80.00")
        expect(phone.locator("#pos-dist")).to_have_text("23.1% away")
        expect(phone.locator("#danger-label")).to_have_text("Safe")
        expect(phone.locator("#close")).to_have_text("Cash out +10,000.00")

        mark(85)
        expect(phone.locator("#pos-pnl")).to_have_text("−37,500.00")
        expect(phone.locator("#pos-pct")).to_have_text("−75.0%")
        expect(phone.locator("#balance")).to_have_text("12,500.00")
        expect(phone.locator("#pos-dist")).to_have_text("5.9% away")
        expect(phone.locator("#danger-label")).to_have_text("Danger")
        expect(card).to_have_attribute("data-danger", "danger")

        mark(79)
        expect(card).to_have_attribute("data-state", "dead")
        expect(card).to_have_class("pos-card boom")
        expect(phone.locator("#cooldown")).to_contain_text(re.compile(r"Liquidated · next slug in (1:00|0:[0-5]\d)"))
        expect(phone.locator("#up")).to_be_disabled()
        phone.reload()
        expect(card).to_have_attribute("data-state", "dead")
        expect(phone.locator("#refill")).to_be_visible()
        context.close()
    browser.close()
    print("Simple and advanced position cards showed exact stakes, unrealized P&L, liquidation distance, danger and the liquidation cooldown.")
