"""Source-checkout setup. The offline laptop kit already contains both files."""

import hashlib
import platform
import shutil
import tempfile
import urllib.request
from pathlib import Path
from zipfile import ZipFile

from speech import LIBRARY, MODEL, RUNTIME

if platform.system() != "Linux" or platform.machine() != "x86_64":
    raise SystemExit("Use an x86-64 Linux laptop for the bundled speech engine.")

RUNTIME.mkdir(exist_ok=True)


def fetch(url, sha, dest):
    print("Downloading", url.split("/")[-1], flush=True)
    with urllib.request.urlopen(url, timeout=90) as src, dest.open("wb") as out:
        shutil.copyfileobj(src, out)
    if hashlib.sha256(dest.read_bytes()).hexdigest() != sha:
        raise SystemExit("Download failed its checksum. Please try again.")


with tempfile.TemporaryDirectory(dir=RUNTIME) as directory:
    part = Path(directory) / "download"
    fetch(
        "https://files.pythonhosted.org/packages/fc/ca/83398cfcd557360a3d7b2d732aee1c5f6999f68618d1645f38d53e14c9ff/"
        "vosk-0.3.45-py3-none-manylinux_2_12_x86_64.manylinux2010_x86_64.whl",
        "25e025093c4399d7278f543568ed8cc5460ac3a4bf48c23673ace1e25d26619f",
        part,
    )
    with ZipFile(part) as wheel:
        LIBRARY.write_bytes(wheel.read("vosk/libvosk.so"))
    fetch(
        f"https://alphacephei.com/vosk/models/{MODEL.name}.zip",
        "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498",
        part,
    )
    with ZipFile(part) as model:
        model.extractall(RUNTIME)
