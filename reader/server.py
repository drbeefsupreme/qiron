"""Run the prompter beside the microphone, never on the exposed Pi web server."""

import argparse
import http.client
import json
import mimetypes
import secrets
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from panel import Panel
from speech import Speech
from vocal import EXECUTABLE, Desktop

HERE = Path(__file__).resolve().parent
STATIC = HERE.parent / "priv/static"
UI = HERE / "ui"


def files():
    paths = {"/" + p.name: p for p in UI.iterdir() if p.is_file()}
    for pattern in (
        "compositor.js",
        "screen-cues.js",
        "*.gif",
        "math/catalog.json",
        "math/*.gif",
        "math/posters/*.png",
        "math/space.*",
        "terminal/fonts/jetbrains-mono-latin-400*",
        "terminal/fonts/OFL-JetBrainsMono.txt",
    ):
        for p in STATIC.glob(pattern):
            paths["/" + p.relative_to(STATIC).as_posix()] = p
    return paths


class Session:
    def __init__(self):
        self.token = secrets.token_hex(24)
        self.assets = files()
        self.catalog = json.loads(self.assets["/math/catalog.json"].read_text())
        self.pi_lock, self.mic_lock = threading.Lock(), threading.Lock()
        self.panel = self.owner = self.listener = None
        self.speech, self.desktop = Speech(), Desktop()
        self.last_mic = self.last_pi = 0

    def pi(self, client, op, body):
        with self.pi_lock:
            if op == "connect":
                if (
                    self.owner
                    and self.owner != client
                    and time.monotonic() - self.last_pi < 12
                ):
                    raise ValueError("Disconnect the Pi in the other reader tab first.")
                panel = Panel(body["address"], body["password"], self.catalog)
                result = panel.status()
                self.owner, self.panel = client, panel
                self.last_pi = time.monotonic()
                return result
            if not self.panel or client != self.owner:
                raise ValueError("Connect the Pi again.")
            try:
                self.last_pi = time.monotonic()
                if op == "disconnect":
                    self.owner = self.panel = None
                    return {}
                if op == "standby":
                    self.panel.revision = None
                elif op == "arm":
                    self.panel.arm(body["keys"])
                    if body["key"]:
                        return self.panel.cue(body["key"])
                elif op == "cue":
                    return self.panel.cue(body.get("key"), body["action"])
                elif op != "status":
                    raise ValueError("Unknown panel action.")
                return self.panel.status()
            except Exception:
                self.panel.revision = None
                raise

    def mic(self, client, op, body):
        with self.mic_lock:
            if self.listener and self.listener != client:
                raise ValueError("Stop listening in the other reader tab first.")
            self.last_mic = time.monotonic()
            if op == "listen":
                self.stop()
                self.speech.start(body["words"])
                if body.get("desktop"):
                    self.desktop.start(
                        body["text"], len(body["words"]), body["slides"], body["slide"]
                    )
                self.listener = client
                return {}
            if op == "stop":
                self.stop()
                return {}
            if self.listener != client:
                raise ValueError("Listening ended. Start the mic again.")
            if op == "pcm":
                return self.speech.feed(body)
            if op == "vocal":
                return self.desktop.status()
            if op == "seek" and self.desktop.active:
                self.desktop.seek(body["slide"])
                return {}
            raise ValueError("Unknown speech action.")

    def stop(self):
        self.listener = None
        self.speech.stop()
        self.desktop.stop()

    def expire(self):
        while True:
            time.sleep(3)
            with self.pi_lock:
                if time.monotonic() - self.last_pi > 15:
                    self.owner = self.panel = None
            with self.mic_lock:
                if self.listener and time.monotonic() - self.last_mic > 15:
                    try:
                        self.stop()
                    except (ValueError, OSError, KeyError):
                        self.desktop.close()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    @property
    def host(self):
        return "127.0.0.1:" + str(self.server.server_port)

    def reply(self, data, status=200, mime="application/json"):
        if not isinstance(data, bytes):
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; "
            "form-action 'none'; style-src 'self' 'unsafe-inline'",
        )
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        if self.headers.get("Host") != self.host:
            return self.reply({}, 403)
        session = self.server.session
        path = self.path.partition("?")[0]
        asset = session.assets.get("/index.html" if path == "/" else path)
        if not asset:
            return self.reply({}, 404)
        content = asset.read_bytes()
        if asset.name == "index.html":
            content = content.replace(
                b'data-local=""',
                (
                    'data-local="'
                    + session.token
                    + '"'
                    + (" data-vocal" if EXECUTABLE else "")
                ).encode(),
            )
        mime = (
            "text/javascript"
            if asset.suffix == ".mjs"
            else mimetypes.guess_type(asset.name)[0]
        )
        self.reply(content, mime=mime or "application/octet-stream")

    def do_POST(self):
        session = self.server.session
        client = self.headers.get("X-Tab")
        if (
            self.headers.get("Host") != self.host
            or not client
            or self.headers.get("Origin") != "http://" + self.host
            or self.headers.get("X-Reader") != session.token
        ):
            return self.reply({}, 403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 2_000_000:
                raise ValueError("Request too large or empty.")
            payload = self.rfile.read(size)
            if self.path.startswith("/pi/"):
                result = session.pi(client, self.path[4:], json.loads(payload))
            elif self.path.startswith("/mic/"):
                result = session.mic(
                    client,
                    self.path[5:],
                    payload if self.path == "/mic/pcm" else json.loads(payload),
                )
            else:
                return self.reply({}, 404)
            self.reply(result)
        except (
            ValueError,
            OSError,
            http.client.HTTPException,
            TypeError,
            KeyError,
        ) as error:
            self.reply({"error": str(error)}, 400)


def main():
    parser = argparse.ArgumentParser(description="Chiron Reader")
    parser.add_argument("--port", type=int, default=4317)
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    except OSError as e:
        raise SystemExit(f"{e}. Try ./start-chiron --port 4318") from e
    server.session = session = Session()
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"Chiron Reader   {url}   •   Ctrl+C to quit", flush=True)
    threading.Thread(target=session.expire, daemon=True).start()
    if not args.no_open:
        threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        with session.mic_lock:
            try:
                session.stop()
            finally:
                session.desktop.close()
                session.speech.close()


if __name__ == "__main__":
    main()
