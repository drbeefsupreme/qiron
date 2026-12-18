"""The laptop reader driving the real booth through to a flash-panel serial simulator."""

import os
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from show import show

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "firmware/scripts"))
from flash_pack import catalog, select


@contextmanager
def laptop():
    server = subprocess.Popen(
        [sys.executable, "reader/server.py", "--port", "0", "--no-open"],
        stdout=subprocess.PIPE,
        cwd=ROOT,
        text=True,
    )
    try:
        yield server.stdout.readline().split()[2]
    finally:
        server.terminate()
        server.wait(timeout=5)


def suite(browser, url, pi, password, sim, speech):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(7000)
    page.goto(url)
    find = page.locator
    expect(find("#title")).to_have_text("The knot test")
    assert page.request.post(url + "pi/arm", data={}).status == 403
    assert page.request.get(url + "server.py").status == 404
    page.click("#demo")
    expect(find(".word.done").first).to_be_visible()
    page.keyboard.press("Space")
    page.keyboard.press("Home")
    page.click("#edit")
    find("#text").fill("[CHIRON nope]\nOne.")
    expect(find("#apply")).to_be_disabled()
    find("#text").fill(
        "Look at this knot.\n[CHIRON lasagna]\nThe history of the knot.\n[CHIRON shades]\nHands off the medals."
    )
    find("#text").evaluate("e => e.setSelectionRange(0,0)")
    find("#search").fill("all-seeing")
    page.click("#catalog button")
    page.click("#apply")
    page.reload()
    expect(find("#count")).to_have_text("01 / 03")
    page.keyboard.press("ArrowRight")
    expect(find("#sceneTitle")).to_have_text("Skein lasagna")
    page.keyboard.press("Home")
    page.click("#mirror")
    expect(find("body")).to_have_class("mirrored")
    page.click("#mirror")
    page.keyboard.press("f")
    expect(find("aside")).to_be_hidden()
    page.keyboard.press("Escape")
    expect(find("aside")).to_be_visible()
    booth = browser.new_context(
        http_credentials={"username": "beef", "password": password}
    )

    def state():
        return booth.request.get(pi + "/api/panel").json()

    def connect():
        page.click("#connect")
        find("#address").fill(pi)
        find("#password").fill(password)
        page.click("#link")
        expect(find("#arm")).to_be_enabled(timeout=9000)
        assert "password" not in page.evaluate("JSON.stringify(localStorage)")
        assert not find("#password").input_value()

    for _ in range(80):
        if state()["ready"]:
            break
        time.sleep(0.1)
    connect()
    assert state()["live_preset_id"] == "gif"
    page.click("#arm")
    expect(find("#status")).to_have_text("On panel")
    expect(find("#demo")).to_be_disabled()
    assert state()["live_preset_id"] == "math-knot"
    sim.expect(41, bytes([44, 0, 0, 106, 32, 104]))
    if speech:
        # Optional 16-bit WAV with a leading pause, "Look at this knot",
        # a pause, "Chiron, next slide", a pause, "Chiron, go back".
        page.click("#listen")
        expect(find("#micState")).to_have_text("Listening")
        expect(find("#sceneTitle")).to_have_text("Skein lasagna", timeout=10000)
        expect(find("#sceneTitle")).to_have_text("Medal glasses", timeout=10000)
        expect(find("#sceneTitle")).to_have_text("Skein lasagna", timeout=10000)
        page.click("#listen")
        expect(find("#micState")).to_have_text("Mic off")
    else:
        page.keyboard.press("ArrowRight")
        expect(find("#sceneTitle")).to_have_text("Skein lasagna")
    sim.expect(41, bytes([44, 0, 0, 106, 69]))
    page.click("#hold")
    page.click("#next")
    expect(find("#sceneTitle")).to_have_text("Skein lasagna")
    assert state()["live_preset_id"] == "math-lasagna"
    page.click("#hold")
    expect(find("#sceneTitle")).to_have_text("Medal glasses")
    sim.expect(41, bytes([44, 0, 0, 120]))
    page.click("#again")
    sim.expect(53, b"")
    page.click("#connect")
    expect(find("#status")).to_have_text("Standby")
    page.click("#prev")
    expect(find("#sceneTitle")).to_have_text("Skein lasagna")
    assert state()["live_preset_id"] == "math-shades"
    page.click("#edit")
    find("#text").fill("[CHIRON monster]\nUnavailable.")
    page.click("#apply")
    page.click("#connect")
    expect(find("#arm")).to_be_disabled()
    expect(find("#availability")).to_contain_text("Unavailable")
    page.keyboard.press("Escape")
    page.click("#edit")
    page.click("#sample")
    page.click("#apply")
    page.click("#connect")
    page.click("#arm")
    expect(find("#status")).to_have_text("On panel")
    assert booth.request.post(
        pi + "/api/operator", data={"preset": "math-seven"}, headers={"x-qiron": "1"}
    ).ok
    page.click("#next")
    expect(find("#status")).not_to_have_text("On panel")
    assert state()["live_preset_id"] == "math-knot"
    assert state()["preset_id"] == "math-seven"
    assert booth.request.post(
        pi + "/api/operator", data={"preset": "math-knot"}, headers={"x-qiron": "1"}
    ).ok
    if find("#status").inner_text() == "Rehearsal":
        connect()
    else:
        page.click("#connect")
    page.click("#arm")
    expect(find("#status")).to_have_text("On panel")
    sim.detach()
    expect(find("#status")).to_have_text("Rehearsal", timeout=10000)
    assert not errors, errors
    page.close()
    booth.close()


if __name__ == "__main__":
    with show() as (pi, password, sim), laptop() as url, sync_playwright() as p:
        items, plan = catalog(ROOT / "priv/static")
        sim.detach()
        sim.flash_ids = [4] + [items[k]["id"] for k in select(items, plan, "v4")]
        sim.attach()
        wav = os.getenv("READER_TEST_WAV")
        args = ["--no-sandbox"]
        if wav:
            args += [
                "--use-fake-ui-for-media-stream",
                "--use-fake-device-for-media-stream",
                "--use-file-for-fake-audio-capture=" + wav + "%noloop",
            ]
        browser = p.chromium.launch(
            executable_path=os.environ.get("CHROMIUM"), args=args
        )
        suite(browser, url, pi, password, sim, wav)
        browser.close()
        print("Reader rehearsal passed.")
