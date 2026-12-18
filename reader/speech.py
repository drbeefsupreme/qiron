"""Local 16 kHz speech recognition. No Python wheels required on the shoot laptop."""

import ctypes as c
import json
import os
from pathlib import Path

RUNTIME = Path(__file__).resolve().parent / "runtime"
MODEL = RUNTIME / "vosk-model-small-en-us-0.15"
LIBRARY = RUNTIME / "libvosk.so"
# Include a phonetic spelling for speakers who pronounce Chiron "kye-ron".
WAKES = ("chiron", "kai ron")
ACTIONS = (
    "next slide",
    "go back",
    "previous slide",
    "again",
    "hold",
    "freeze",
    "hold screen",
    "repeat cue",
    "follow",
    "blackout",
    "melt",
    "reset",
)


def grammar(words):
    # Vocal Teleprompter 1.9 speech/mod.rs: trigrams plus individual words for pickups.
    words = [
        "".join(c for c in w.lower().replace("’", "'") if c.isalnum() or c == "'")
        for w in words
    ]
    words = list(filter(bool, words))
    phrases = [" ".join(row) for row in zip(words, words[1:], words[2:])]
    phrases.extend(words)
    phrases.extend(f"{wake} {action}" for wake in WAKES for action in ACTIONS)
    phrases.extend(("this slide", "next slide please", "[unk]"))
    return json.dumps(list(dict.fromkeys(phrases))).encode()


class Speech:
    def __init__(self):
        self.model = self.decoder = None

    def load(self):
        if not LIBRARY.exists() or not (MODEL / "am/final.mdl").exists():
            raise ValueError(
                "Missing English speech files. Run python3 reader/download.py first."
            )
        lib = self.lib = c.CDLL(str(LIBRARY))
        pointer, string = c.c_void_p, c.c_char_p
        for name, result, *args in (
            ("set_log_level", None, c.c_int),
            ("model_new", pointer, string),
            ("model_free", None, pointer),
            ("recognizer_new_grm", pointer, pointer, c.c_float, string),
            ("recognizer_accept_waveform", c.c_int, pointer, string, c.c_int),
            ("recognizer_partial_result", string, pointer),
            ("recognizer_result", string, pointer),
            ("recognizer_free", None, pointer),
        ):
            method = getattr(lib, "vosk_" + name)
            method.restype, method.argtypes = result, args
        lib.vosk_set_log_level(-2)
        self.model = lib.vosk_model_new(os.fsencode(MODEL))
        if not self.model:
            raise ValueError("Vosk could not read the English model.")

    def start(self, words):
        if (
            not isinstance(words, list)
            or not all(isinstance(w, str) for w in words)
            or len(words) > 25000
        ):
            raise ValueError("Please use a script of at most 25,000 words.")
        self.stop()
        if not self.model:
            self.load()
        self.decoder = self.lib.vosk_recognizer_new_grm(
            self.model, 16000, grammar(words)
        )
        if not self.decoder:
            raise ValueError("Vosk could not prepare this script.")

    def feed(self, pcm):
        if not self.decoder or not pcm or len(pcm) % 2 or len(pcm) > 32000:
            raise ValueError("Restart listening to reconnect the microphone.")
        state = self.lib.vosk_recognizer_accept_waveform(self.decoder, pcm, len(pcm))
        if state < 0:
            raise ValueError("Could not process microphone audio.")
        result = (
            self.lib.vosk_recognizer_result
            if state
            else self.lib.vosk_recognizer_partial_result
        )
        words = json.loads(result(self.decoder))["text" if state else "partial"]
        return {"text": words, "final": bool(state)}

    def stop(self):
        if self.decoder:
            self.lib.vosk_recognizer_free(self.decoder)
            self.decoder = None

    def close(self):
        self.stop()
        if self.model:
            self.lib.vosk_model_free(self.model)
            self.model = None
