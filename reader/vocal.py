"""Optional connection to the stock Vocal Teleprompter desktop via its stdio MCP server."""

import json
import os
import select
import shutil
import subprocess
import time

EXECUTABLE = os.getenv("VOCAL_TELEPROMPTER") or shutil.which("vocal-teleprompter")


class Desktop:
    def __init__(self):
        self.process = None
        self.sequence = 0
        self.active = False
        self.checked = 0

    def rpc(self, method, params, notify=False):
        self.sequence += 1
        message = {"jsonrpc": "2.0", "method": method, "params": params}
        if not notify:
            message["id"] = self.sequence
        proc = self.process
        proc.stdin.write(json.dumps(message).encode() + b"\n")
        proc.stdin.flush()
        if notify:
            return
        if not select.select([proc.stdout], [], [], 4 if self.active else 21)[0]:
            self.close()
            raise ValueError(
                "Vocal Teleprompter stopped responding. Check its AI connector."
            )
        line = proc.stdout.readline()
        if not line:
            raise ValueError("The Vocal Teleprompter connector exited.")
        reply = json.loads(line)
        if "error" in reply or reply["id"] != self.sequence:
            raise ValueError("Unexpected Vocal Teleprompter reply.")
        return reply["result"]

    def call(self, name, **args):
        result = self.rpc("tools/call", {"name": name, "arguments": args})
        if result.get("isError"):
            raise ValueError(result["content"][0]["text"])
        return result["structuredContent"]

    def start(self, text, words, slides, slide):
        if not EXECUTABLE:
            raise ValueError(
                "Install Vocal Teleprompter 1.9 or select Built-in in Settings."
            )
        if self.process is None or self.process.poll() is not None:
            self.process = subprocess.Popen(
                [EXECUTABLE, "--mcp"],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
            )
            self.rpc(
                "initialize",
                {
                    "protocolVersion": "2025-06-18",
                    "capabilities": {},
                    "clientInfo": {"name": "Chiron Reader", "version": "1.0"},
                },
            )
            self.rpc("notifications/initialized", {}, True)
        status = self.call("get_status")
        if status["listening"] or status["countingDown"]:
            raise ValueError(
                "Stop the active session in Vocal Teleprompter before starting here."
            )
        if status["settings"].get("readingMode") == "classic":
            raise ValueError("Select Voice mode in Vocal Teleprompter first.")
        current = self.call("get_script")
        if current["text"] != text:
            current = self.call("load_script", text=text, mode="replace")
        if current["words"] != words or current["slides"] != slides:
            raise ValueError(
                "Desktop word counts differ. Choose English in Vocal or use Built-in."
            )
        self.text = text
        self.slides = slides
        self.checked = 0
        self.seek(slide)
        self.call("control", action="start")
        self.active = True

    def status(self):
        if not self.active:
            raise ValueError("Vocal Teleprompter session ended.")
        info = self.call("get_status")
        if time.monotonic() - self.checked > 2:
            if self.call("get_script")["text"] != self.text:
                self.active = False
                raise ValueError("The desktop script changed. Restart listening.")
            self.checked = time.monotonic()
        return {
            k: info[k]
            for k in (
                "currentSlide",
                "spokenWords",
                "paused",
                "countingDown",
                "listening",
            )
        }

    def seek(self, slide):
        if not 1 <= slide <= self.slides:
            raise ValueError("Invalid slide.")
        for _ in range(self.slides + 2):
            index = self.call("get_status")["currentSlide"]
            if index == slide:
                # Also reset the current card for a pickup midway through it.
                if _ == 0:
                    direction = "previous_slide" if index == 1 else "next_slide"
                    self.call("control", action=direction)
                    if index > 1 and index < self.slides:
                        time.sleep(0.055)
                        self.call("control", action="previous_slide")
                return
            self.call(
                "control", action="next_slide" if index < slide else "previous_slide"
            )
            time.sleep(0.055)
        raise ValueError("Could not seek in Vocal Teleprompter.")

    def stop(self):
        if self.active:
            try:
                self.call("control", action="stop")
            finally:
                self.active = False

    def close(self):
        if self.process:
            self.process.terminate()
            try:
                self.process.wait(timeout=1)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()
            self.process = None
        self.active = False
