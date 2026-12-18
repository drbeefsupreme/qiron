"""Small, deliberately narrow adapter for the existing Pi booth protocol."""

import base64
import http.client
import ipaddress
import json
import socket
import time
from urllib.parse import urlsplit


def destination(address):
    url = urlsplit(address if "://" in address else "http://" + address)
    if (
        url.scheme != "http"
        or url.username is not None
        or not url.hostname
        or url.path not in ("", "/")
        or url.query
        or url.fragment
    ):
        raise ValueError(
            "Use the Pi hostname or LAN address, for example chyron.local:4000."
        )
    port = url.port or 4000
    # Resolve once, then pin to a LAN address. No HTTP redirects or system proxy.
    for _, _, _, _, peer in socket.getaddrinfo(
        url.hostname, port, type=socket.SOCK_STREAM
    ):
        ip = ipaddress.ip_address(peer[0])
        if (
            ip.is_loopback
            or ip.is_private
            and not (ip.is_unspecified or ip.is_link_local or ip.is_reserved)
        ):
            return peer[0], port
    raise ValueError("Only local network Pi addresses are supported.")


class Panel:
    def __init__(self, address, password, catalog):
        self.host, self.port = destination(address.strip())
        self.auth = "Basic " + base64.b64encode(("beef:" + password).encode()).decode()
        self.catalog = {item["key"]: item for item in catalog}
        self.revision = None

    def request(self, command=None):
        conn = http.client.HTTPConnection(self.host, self.port, timeout=3)
        headers = {
            "Authorization": self.auth,
            "x-qiron": "1",
            "Content-Type": "application/json",
        }
        try:
            if command is not None:
                conn.request("POST", "/api/operator", json.dumps(command), headers)
            else:
                conn.request("GET", "/api/panel", headers=headers)
            response = conn.getresponse()
            data = response.read(2_000_000)
            if response.status == 401:
                raise ValueError("The Pi rejected the operator password.")
            if response.status != 200:
                raise ValueError(
                    f"Pi returned {response.status}. Check the booth and reconnect."
                )
            return json.loads(data)
        finally:
            conn.close()

    def read(self):
        state = self.request()
        if state.get("status") != "connected":
            raise ValueError("Teensy offline. Check the USB connection and reconnect.")
        if state["readiness"] == "error":
            raise ValueError(state["error"] or "The panel rejected the draft.")
        return state

    def scenes(self, state):
        ids = state["flash_ids"]

        def supported(key):
            item = self.catalog.get(key)
            return item and (
                item["id"] in ids if ids is not None else item["group"] != "Shoot"
            )

        def available(widget):
            return (
                supported(widget[5:])
                if widget.startswith("math-")
                else (
                    widget != "sd"
                    and (
                        ids is None
                        or widget
                        not in {
                            "crow",
                            "daniel",
                            "santa",
                            "intro",
                            "peter",
                            "buffett",
                            "snake",
                        }
                    )
                )
            )

        scenes = {"beef": "beef"}
        for key, item in self.catalog.items():
            if item["group"] != "Overlays" and all(
                supported(k) for k in item.get("layers", [key])
            ):
                scenes[key] = "math-" + key
        for item in state["presets"]:
            if item["id"].startswith("stack-") and all(
                map(available, item.get("widgets", []))
            ):
                scenes[item["id"]] = item["id"]
        return scenes

    def status(self):
        state = self.read()
        if self.revision is not None:
            self.check(state)
        scenes = self.scenes(state)
        live = state["live_preset_id"]
        return {
            "available": list(scenes),
            "saved": [
                i
                for i in state["presets"]
                if i["id"].startswith("stack-") and i["id"] in scenes
            ],
            "live": live.removeprefix("math-"),
            "widgets": state["widgets"],
            "layers": state["layers"],
            "brightness": state["brightness"],
            "hue": state["live_hue"],
            "melt": state["live_melt"],
            "dirty": state["dirty"],
            "ready": state["ready"],
            "armed": self.revision is not None,
        }

    def check(self, state):
        if (
            state["dirty"]
            or self.revision is not None
            and state["revision"] != self.revision
        ):
            raise ValueError(
                "Booth changed or has an unsent draft. Check the designer before arming."
            )
        if not state["ready"]:
            raise ValueError("Panel still loading. Try again when ready.")

    def arm(self, keys):
        state = self.read()
        self.check(state)
        available = self.scenes(state)
        missing = [key for key in keys if key and key not in available]
        if missing:
            raise ValueError(
                "Unavailable on this panel: " + ", ".join(dict.fromkeys(missing))
            )
        self.revision = state["revision"]

    def cue(self, key, action="show"):
        if self.revision is None:
            raise ValueError("Arm the panel first.")
        state = self.read()
        self.check(state)
        target = self.scenes(state).get(key)
        if action == "again":
            self.request({"restart": self.revision})
        elif action in ("melt", "reset"):
            self.request(
                {
                    "live_fx": {
                        "melt": 70 if action == "melt" else 0,
                        "hue": state["live_hue"] if action == "melt" else 0,
                    }
                }
            )
        elif action != "show" or not target:
            raise ValueError("That scene is unavailable on the panel.")
        elif target != state["live_preset_id"]:
            self.request({"preset": target})
            expected = self.revision + 1
            deadline = time.monotonic() + 6
            while True:
                draft = self.read()
                if (
                    draft["preset_id"] != target
                    or draft["revision"] != expected
                    or not draft["dirty"]
                ):
                    raise ValueError(
                        "Another operator changed the draft. Nothing taken."
                    )
                if draft["ready"]:
                    break
                if time.monotonic() > deadline:
                    raise ValueError("Panel did not finish loading. Check the booth.")
                time.sleep(0.045)
            self.request({"take": expected})
            self.revision = expected + 1
        result = self.status()
        if action == "show" and result["live"] != key:
            raise ValueError("The Pi did not confirm the requested scene.")
        return result
