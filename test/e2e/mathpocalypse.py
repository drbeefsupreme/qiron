"""Rehearse consecutive takes with the real controller, a fake serial port and Chromium."""

import os
import sys
from pathlib import Path

from PIL import Image, ImageSequence
from playwright.sync_api import expect, sync_playwright
from show import show


def rehearse(browser, url, password, panel):
    assert browser.new_page().request.get(url + "/mathpocalypse").status == 401
    context = browser.new_context(http_credentials={"username": "beef", "password": password})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "/mathpocalypse?cuts")
    expect(page.locator("#gallery button")).to_have_count(26)
    expect(page.locator("#title")).to_have_text("Jacobian collision")
    page.click('[data-frame="80"]')
    expect(page.locator("#seconds")).to_have_text("3.20")
    page.click("#read")
    expect(page.locator("#proof")).to_contain_text("Jacobian determinant −2")
    expect(page.locator("#proof a").first).to_have_attribute(
        "href", "https://gist.github.com/tulior/cc8e70f71804c6a5daccbf2ac30a3300"
    )
    page.keyboard.press("Escape")
    page.keyboard.press("ArrowRight")
    expect(page.locator("#time")).to_have_value("81")
    page.click("#designer")
    expect(page.locator("#title")).to_have_text("Jacobian collision")
    assert page.request.get(url + "/api/panel").json()["preset_id"] == "gif"
    page.goto(url + "/mathpocalypse")

    def el(name):
        return page.locator("#" + name)

    def scene(key):
        page.locator(f'[data-key="{key}"]').click()

    def wait_ready():
        expect(el("receipt")).to_contain_text("ready")
        expect(el("take")).to_be_enabled()

    expect(el("count")).to_have_text("74")
    expect(el("take")).to_have_text("Load draftAlt ↵")
    assert page.request.get(url + "/api/panel").json()["preset_id"] == "gif"
    el("take").click()
    wait_ready()
    panel.expect(41, bytes([44, 0, 0, 106, 32, 104]))
    el("download").click()
    with page.expect_download() as download:
        el("renderGif").click()
    assert download.value.path().read_bytes()[:10] == b"GIF89a\x80\x00\x60\x00"
    assert page.request.get(url + "/api/stage").json()["preset_id"] == "gif"
    page.keyboard.press("Alt+Enter")
    expect(el("airTitle")).to_have_text("The all-seeing knot")
    wait_ready()
    page.keyboard.press("r")
    panel.expect(53, b"")
    expect(el("take")).to_be_enabled()
    el("edition").select_option("math-sd-")
    expect(el("layers")).to_contain_text("knot.gif")
    wait_ready()
    start = len(panel.frames)
    scene("rhombus")
    expect(el("title")).to_have_text("The fifth distance")
    panel.expect(41, b"\x27/gifs/math/rhombus.gif", start)
    panel.expect(41, bytes([44, 0, 0, 0]), start)
    wait_ready()
    el("take").click()
    expect(el("airTitle")).to_contain_text("The fifth distance (SD)")
    wait_ready()
    el("take").click()
    panel.expect(39, b"/gifs/math/rhombus.gif")
    expect(el("take")).to_be_enabled()
    el("edition").select_option("math-")
    expect(el("layers")).to_contain_text("The fifth distance")
    el("add").click()
    page.get_by_role("button", name="Text", exact=True).click()
    page.get_by_role("button", name="Feature scroll", exact=True).click()
    el("text").fill("FIVE")
    el("speed").fill("21")
    el("submit").click()
    expect(el("layers")).to_contain_text("Feature scroll")
    wait_ready()
    panel.expect(41, b"\x05" + bytes([255]) * 4 + b"FIVE")
    el("add").click()
    el("layerSearch").fill("halo")
    page.locator("#choices button").first.click()
    expect(el("layers")).to_contain_text("Halo")
    page.get_by_role("button", name="Send Halo back").click()
    expect(page.locator("#layers li").nth(1)).to_contain_text("Halo")
    el("melt").press("ArrowRight")
    expect(page.locator('[for="melt"] + input + output')).to_have_text("1%")
    wait_ready()
    el("save").click()
    el("name").fill("My fifth pair")
    el("submit").click()
    expect(el("title")).to_have_text("My fifth pair")
    page.get_by_role("button", name="Timeline", exact=True).click()
    for key, title in (
        ("collision", "Jacobian collision"),
        ("lasagna", "Skein lasagna"),
        ("tori", "Parallel tori"),
    ):
        scene(key)
        expect(el("title")).to_have_text(title)
        wait_ready()
        el("download").click()
        with page.expect_download() as export:
            el("renderGif").click()
        with Image.open(export.value.path()) as loop:
            assert loop.size == (128, 96)
            assert [frame.info["duration"] for frame in ImageSequence.Iterator(loop)] == [40] * 160
    page.get_by_role("button", name="Portraits", exact=True).click()
    expect(el("count")).to_have_text("20")
    scene("erdos")
    expect(el("title")).to_have_text("Paul Erdős")
    expect(el("airTitle")).to_contain_text("The fifth distance")
    with page.expect_popup() as other:
        el("output").click()
    expect(other.value.locator("body > canvas")).to_be_visible()
    assert other.value.locator("button").count() == 0
    page.keyboard.press("ArrowRight")
    expect(el("title")).to_have_text("Alexander Grothendieck")
    page.get_by_role("button", name="Saved scenes").click()
    page.locator("#list button").first.click()
    expect(el("title")).to_have_text("My fifth pair")
    wait_ready()
    el("take").click()
    expect(el("airTitle")).to_have_text("My fifth pair")
    el("stars").click()
    expect(el("stars")).to_have_class("active")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.body.scrollWidth") == 390
    page.set_viewport_size({"width": 1440, "height": 900})
    repo = Path(__file__).resolve().parents[2]
    sys.path.insert(0, str(repo / "firmware/scripts"))
    from flash_pack import catalog, select

    items, plan = catalog(repo / "priv/static")
    def swap(pack):
        panel.detach()
        start = len(panel.frames)
        panel.flash_ids = [4] + [items[k]["id"] for k in select(items, plan, pack)]
        panel.attach()
        panel.expect(54, b"", start)
        expect(el("connection")).to_have_text("Flash connected", timeout=10000)
        assert page.request.get(url + "/api/panel").json()["flash_ids"] == panel.flash_ids

    swap("v4")
    expect(el("edition")).to_be_disabled()
    expect(el("splices")).to_be_hidden()
    cues = [k for _, _, keys in plan["scenes"] for k in keys]
    expect(el("count")).to_have_text(str(len(cues)))
    assert page.locator("#list .item").evaluate_all("els => els.map(e => e.dataset.key)") == cues
    scene("shades")
    panel.expect(41, bytes([44, 0, 0, 120]))
    wait_ready()
    el("take").click()
    expect(el("airTitle")).to_have_text("Medal glasses")
    wait_ready()
    el("take").click()
    el("add").click()
    page.get_by_role("button", name="Booth", exact=True).click()
    expect(el("choices")).to_contain_text("Dr. Beef Supreme")
    expect(el("choices")).not_to_contain_text("Dr. Crow")
    page.keyboard.press("Escape")
    page.get_by_role("button", name="All", exact=True).click()
    expect(page.locator('[data-key="tori"]')).to_have_count(0)
    expect(page.locator('[data-key="lasagna"]')).to_have_count(1)
    # The live scene is absent on the new board. Restoring it should fail
    # without blocking a fresh take or erasing the saved scene.
    swap("topology")
    expect(el("receipt")).to_contain_text("unavailable in flash")
    expect(page.locator('[data-key="shades"]')).to_have_count(0)
    scene("tori")
    wait_ready()
    el("take").click()
    expect(el("airTitle")).to_have_text("Parallel tori")
    wait_ready()
    assert not errors, errors


if __name__ == "__main__":
    with show() as device, sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        rehearse(browser, *device)
        browser.close()
    print("Mathpocalypse layered and SD takes passed.")
