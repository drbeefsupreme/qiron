"""PlatformIO pre-script for the flash-only shoot image."""

import hashlib
import sys
from pathlib import Path

# ruff: noqa: F821  # PlatformIO injects Import and env.
Import("env")
project = Path(env.subst("$PROJECT_DIR"))
sys.path.insert(0, str(project / "scripts"))
from flash_pack import pack

directory = Path(env.subst("$BUILD_DIR")) / "films"
directory.mkdir(parents=True, exist_ok=True)
blob = directory / "movies.bin"
data, keys, used = pack(project.parent / "priv/static")
print(
    f"QYRON flash bank: {len(keys)} math layers and Dr. Beef, {used:,}/{len(data):,} bytes"
)
# The build signature must change even when the directory and size stay the same.
source = f'''#pragma once
#define QIRON_MOVIES_SHA "{hashlib.sha256(data).hexdigest()}"
asm(".pushsection .progmem.qiron,\\"a\\"\\n"
    ".balign 16\\n"
    "qyronMovies:\\n"
    ".incbin \\"{blob.as_posix()}\\"\\n"
    ".popsection\\n");
#include "flash_library.h"
'''
header = directory / "film_assets.h"
if not blob.exists() or blob.read_bytes() != data:
    blob.write_bytes(data)
if not header.exists() or header.read_text() != source:
    header.write_text(source)
env.Append(CPPPATH=[str(directory)])
