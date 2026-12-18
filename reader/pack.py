"""Assemble a static demo and an offline Linux kit alongside it."""

import argparse
import shutil
import tarfile
from pathlib import Path

from server import HERE, UI, files
from speech import LIBRARY, MODEL


def build(output, example):
    if not LIBRARY.is_file() or not (MODEL / "am/final.mdl").is_file():
        raise SystemExit("Run python3 reader/download.py before packing the kit.")
    site = output / "rehearsal"
    site.mkdir(parents=True)
    tar = output / "chiron-reader-linux-x64.tar.gz"
    with tarfile.open(tar, "w:gz", compresslevel=5) as kit:

        def add(path, name):
            kit.add(path, arcname="chiron-reader/" + name)

        add(HERE.parent / "start-chiron", "start-chiron")
        add(HERE / "README.md", "README.md")
        add(HERE / "Apache-2.0.txt", "reader/Apache-2.0.txt")
        for path in HERE.glob("*.py"):
            if path.name != "pack.py":
                add(path, "reader/" + path.name)
        add(LIBRARY, "reader/runtime/" + LIBRARY.name)
        add(MODEL, "reader/runtime/" + MODEL.name)
        if example:
            add(example, "examples/" + example.name)
        for key, path in files().items():
            target = site / key[1:]
            target.parent.mkdir(parents=True, exist_ok=True)
            if key == "/compositor.js":
                # A static site may be mounted below a subpath.
                target.write_text(
                    path.read_text().replace('"/dr-beef.gif"', '"dr-beef.gif"')
                )
            else:
                shutil.copyfile(path, target)
            add(path, ("reader/ui" if path.parent == UI else "priv/static") + key)
    print(tar, site, sep="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path, help="New output directory")
    parser.add_argument(
        "--example", type=Path, help="Optional text script for the private tarball only"
    )
    args = parser.parse_args()
    build(args.output, args.example)
