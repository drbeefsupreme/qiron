"""Pack full-canvas loops for method 39 on an unmodified Teensy."""

import sys
from pathlib import Path
from shutil import copyfile

from mathpocalypse import BANK, OUT, canvas, draw, timing, write


def export(root, only=()):
    folder = root / "gifs/math"
    folder.mkdir(exist_ok=True, parents=True)
    for item in BANK:
        if item["group"] in ("Overlays", "Shoot") or only and item["key"] not in only:
            continue
        key = item["key"]
        name = key + ".gif"
        if item["group"] == "Portraits" or "renderer" in item:
            # Full-canvas disposal 2 clears transparent pixels to black on the stock decoder.
            # Layered playback uses the very same file with transparency preserved.
            copyfile(OUT / name, folder / name)
            continue
        layers = item.get("layers", [key])
        n, delay = timing(key)
        frames = []
        for i in range(n):
            frame = canvas()
            for layer in layers:
                size, ms = timing(layer)
                t = ((i * delay // ms) % size) / size
                film = draw(layer, t)
                if len(film.palette.palette) > len(frame.palette.palette):
                    frame.putpalette(film.palette.palette)
                mask = film.point([0] + [255] * 255, "L")
                frame.paste(film, (0, 0), mask)
            frames.append(frame)
        write(folder / name, frames, delay, False)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Usage: python art/math_card.py OUTPUT_DIRECTORY [KEY ...]")
    export(Path(sys.argv[1]), sys.argv[2:])
