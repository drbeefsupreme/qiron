import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from show import show

shots = os.getenv("SHOTS")

geometry = """() => {
  const aside = document.querySelector(".preset-sidebar").getBoundingClientRect();
  const editor = document.querySelector(".booth-panel").getBoundingClientRect();
  const side = document.querySelector(".preset-sticky").getBoundingClientRect();
  const rail = document.getElementById("preset-rail");
  const monitor = document.querySelector(".mix-monitor").getBoundingClientRect();
  const selected = rail.querySelector('[aria-pressed="true"]').getBoundingClientRect();
  const box = rail.getBoundingClientRect();
  return {asideHeight: aside.height, asideBottom: aside.bottom, editorHeight: editor.height, top: side.top, bottom: side.bottom, height: side.height, railHeight: rail.clientHeight,
          railScroll: rail.scrollHeight > rail.clientHeight, monitorBottom: monitor.bottom,
          selectedVisible: selected.top >= box.top - 1 && selected.bottom <= box.bottom + 1,
          position: getComputedStyle(document.querySelector(".preset-sticky")).position};
}"""

with show() as (url, password, panel), sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for width, height in [(1280, 800), (1440, 900), (1920, 1080)]:
        booth = browser.new_context(http_credentials={"username": "beef", "password": password},
                                    viewport={"width": width, "height": height})
        page = booth.new_page()
        page.goto(url + "/operator")
        rail = page.locator("#preset-rail")
        expect(rail.locator("button")).to_have_count(17)
        expect(page.locator("#draft-status")).not_to_have_text("Loading draft…")
        g = page.evaluate(geometry)
        assert g["position"] == "sticky", g
        assert abs(g["asideHeight"] - g["editorHeight"]) <= 1, g
        assert abs(g["height"] - min(height - 24, g["asideHeight"] - 35)) <= 3, g
        assert g["railHeight"] >= 144, g
        assert abs(g["monitorBottom"] - g["bottom"]) <= 17, g
        if shots:
            page.screenshot(path=str(Path(shots) / f"sidebar-{width}x{height}.png"))
        room = g["asideHeight"] - 35 - g["height"]
        if width == 1280:
            assert room > 60, g
        if room > 60:
            start = page.evaluate("document.querySelector('.preset-sidebar').getBoundingClientRect().top + scrollY")
            page.evaluate(f"window.scrollTo(0, {int(start + room / 2)})")
            page.wait_for_timeout(300)
            g = page.evaluate(geometry)
            assert abs(g["top"] - 12) <= 1, g
            assert abs(g["bottom"] - (height - 12)) <= 1, g
        if width == 1280:
            if shots:
                page.screenshot(path=str(Path(shots) / "sidebar-1280x800-scrolled.png"))
            assert g["railScroll"], g
            rail.locator('[aria-pressed="true"]').focus()
            for _ in range(16):
                page.keyboard.press("ArrowDown")
            last = rail.locator("button").last
            expect(last).to_have_attribute("aria-pressed", "true")
            expect(last).to_be_focused()
            assert page.evaluate(geometry)["selectedVisible"]
            for _ in range(16):
                page.keyboard.press("ArrowUp")
            expect(rail.locator("button").first).to_have_attribute("aria-pressed", "true")
            assert page.evaluate(geometry)["selectedVisible"]
            last.click()
            expect(last).to_have_attribute("aria-pressed", "true")
            page.reload()
            expect(rail.locator("button").last).to_have_attribute("aria-pressed", "true")
            page.wait_for_timeout(500)
            assert page.evaluate(geometry)["selectedVisible"]
        booth.close()

    phone = browser.new_context(http_credentials={"username": "beef", "password": password},
                                viewport={"width": 390, "height": 844}, is_mobile=True).new_page()
    phone.goto(url + "/operator")
    expect(phone.locator("#preset-rail button")).to_have_count(17)
    g = phone.evaluate(geometry)
    assert g["position"] == "static", g
    assert g["asideHeight"] < 900, g
    assert phone.evaluate("document.documentElement.scrollWidth") <= 390
    assert 100 < g["railHeight"] <= 18 * 16 + 1, g
    if shots:
        phone.screenshot(path=str(Path(shots) / "sidebar-mobile-390.png"))
    browser.close()
    print("The scene sidebar stays pinned at full height on three desktop sizes, scrolls its own list with keyboard navigation, and stacks on phones.")
