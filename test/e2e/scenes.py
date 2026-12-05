import os
import signal
import struct
import subprocess
import tempfile
import tty
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from show import show

ROOT = Path(__file__).resolve().parents[2]
SCENES = ["intro", "telethon", "join", "blood", "degen", "rekt", "gif", "joker", "koyaanisqatsi",
          "obama", "subgenius", "hank", "crow", "beef", "buffett", "snake", "peter"]


def firmware_replies(frames):
    with tempfile.TemporaryDirectory() as work:
        binary = Path(work) / "device"
        subprocess.run(["c++", "-std=c++17", "-Isrc", "src/protocol.cpp", "integration/device.cpp", "-o", binary],
                       cwd=ROOT / "firmware", check=True)
        master, slave = os.openpty()
        tty.setraw(slave)
        device = subprocess.Popen([binary], stdin=master, stdout=master, stderr=subprocess.DEVNULL)
        replies = []
        try:
            with os.fdopen(os.dup(slave), "r+b", buffering=0) as usb:
                for method, payload in frames:
                    usb.write(struct.pack("<BBH", 254, method, len(payload)) + payload)
                    ack = usb.read(1) + usb.read(1)
                    assert ack[0] == 254
                    replies.append(ack[1])
        finally:
            device.kill()
            device.wait()
            os.close(master)
            os.close(slave)
        return replies


def rehearse(browser, url, password, panel, shot=None):
    booth = browser.new_context(http_credentials={"username": "beef", "password": password},
                                viewport={"width": 1600, "height": 1100})
    operator = booth.new_page()
    operator.goto(url + "/operator")
    rail = operator.locator("#preset-rail button[data-preset]")
    expect(rail).to_have_count(len(SCENES))
    assert [b.get_attribute("data-preset") for b in rail.all()] == SCENES
    for scene in SCENES:
        start = len(panel.frames)
        operator.locator(f'[data-preset="{scene}"]').click()
        expect(operator.locator(f'[data-preset="{scene}"]')).to_have_attribute("aria-pressed", "true")
        expect(operator.locator("#take-live")).to_be_enabled()
        draft = booth.request.get(url + "/api/panel").json()
        assert draft["preset_id"] == scene
        operator.locator("#take-live").click()
        panel.expect(42, b"", start)
        live = booth.request.get(url + "/api/stage").json()
        assert live["preset_id"] == scene and live["widgets"] == draft["widgets"]
        stack = next(data for method, data in panel.frames[start:] if method == 41 and data[0] == 44)
        assert len(stack) == 3 + len(draft["widgets"])
        for layer in draft["layers"]:
            if layer["text"]:
                text = struct.pack("<i", -1) + layer["text"].encode()
                assert (41, bytes([layer["id"] - 1]) + text) in panel.frames[start:]
        if shot:
            operator.wait_for_timeout(2500)
            shot(scene, draft["preset_name"], operator.locator("#draft-canvas").evaluate("c => c.toDataURL()"))
    frames = list(panel.frames)
    replies = firmware_replies(frames)
    rejected = [(i, frames[i][0], frames[i][1][:1]) for i, reply in enumerate(replies) if reply]
    assert not rejected, f"Firmware rejected frames {rejected[:8]}"
    assert sum(method == 42 for method, _ in frames) >= len(SCENES)
    booth.close()


if __name__ == "__main__":
    signal.alarm(600)
    with show() as (url, password, panel), sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        rehearse(browser, url, password, panel)
        browser.close()
    print(f"All {len(SCENES)} built-in scenes took live in the booth and the firmware protocol accepted every frame.")
