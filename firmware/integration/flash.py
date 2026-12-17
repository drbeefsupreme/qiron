"""Run after pio run -d firmware -e mathflash. No board or serial device required."""

import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT.parent / "priv/static"
BUILD = ROOT / ".pio/build/mathflash"
sys.path.insert(0, str(ROOT / "scripts"))
import flash_pack as flash


def packet(method, *data):
    return bytes((254, method, len(data), 0, *data))


def test_serial(work, keys, items):
    # Link the USB parser to the real directory in the PlatformIO build.
    src = work / "bank.cpp"
    src.write_text("""
#include "display.h"
#include "films.h"
#include "film_assets.h"
bool display::hasFilm(uint8_t id) { return filmSlot(id) >= 0; }
""")
    subprocess.run(
        [
            "c++",
            "-std=c++17",
            "-DQIRON_FLASH_ONLY",
            "-D__LINUX__",
            "-DreadFLASH=readMem",
            "-Isrc",
            "-I.pio/libdeps/mathflash/AnimatedGIF/src",
            "-I",
            BUILD / "films",
            "src/protocol.cpp",
            "integration/device.cpp",
            src,
            "-o",
            work / "device",
        ],
        cwd=ROOT,
        check=True,
    )
    enabled = {4} | {items[k]["id"] for k in keys}
    reply = bytes([254, 2]) + sum(1 << i for i in enabled).to_bytes(16, "little")
    ok, reject = b"\xfe\x00", b"\xfe\x01"
    commands = [(packet(54), reply), (packet(54, 0), reject)]
    for idx in [2, 3, 4, 5, 6, 18, 19, 22, *range(32, 129)]:
        commands.append((packet(44, 0, 0, idx), ok if idx in enabled else reject))
    commands.extend(
        [
            (packet(47, 5), reject),
            (packet(37, 3), reject),
            (packet(40, 0), ok),
            (packet(41, 44, 3, 7, 127, 4, 110), ok),
            (packet(42), ok),
            (packet(53), ok),
            (packet(54), reply),
        ]
    )
    result = subprocess.run(
        [work / "device"],
        input=b"".join(q for q, _ in commands),
        capture_output=True,
        timeout=5,
        check=True,
    )
    assert result.stdout == b"".join(a for _, a in commands)
    assert b"stack 3 7 127 4 110" in result.stderr
    print("USB bitmap, absent asset rejection, staging and restart passed")


def main():
    items, plan = flash.catalog(ASSETS)
    assert len({i["id"] for i in items.values()}) == len(items)
    for name in plan["packs"]:
        blob, selected, used = flash.pack(ASSETS, name)
        assert len(blob) == flash.LIMIT
        assert (ASSETS / "dr-beef.gif").read_bytes() in blob
        for banned in (2, 3, 5, 6, 18, 19, 22):
            assert not any(
                flash.DIRECTORY.unpack_from(
                    blob, len(flash.MAGIC) + banned * flash.DIRECTORY.size
                )
            )
        print(name, len(selected), used)
    for cases in [("custom", []), ("custom", ["missing"]), ("custom", list(items))]:
        try:
            flash.pack(ASSETS, *cases)
        except ValueError:
            continue
        raise AssertionError("Accepted a bad selection")

    _, swapped_keys, _ = flash.pack(ASSETS, swaps=[("medals", "tori")])
    assert "medals" not in swapped_keys and "tori" in swapped_keys
    assert set(swapped_keys) ^ set(flash.select(items, plan, "v4")) == {
        "medals",
        "tori",
    }
    for swap in [("knot", "tori"), ("absent", "tori"), ("medals", "absent")]:
        try:
            flash.pack(ASSETS, swaps=[swap])
        except ValueError:
            continue
        raise AssertionError("Accepted a bad swap")

    original = BUILD / "firmware.hex"
    v4, keys, _ = flash.pack(ASSETS)
    assert v4 == (BUILD / "films/movies.bin").read_bytes()
    custom, _, _ = flash.pack(ASSETS, "custom", ["lasagna", "tori"])
    with tempfile.TemporaryDirectory() as d:
        work = Path(d)
        swapped, restored = work / "swap.hex", work / "restored.hex"
        flash.replace_bank(original, swapped, custom)
        assert swapped.read_bytes() != original.read_bytes()
        flash.replace_bank(swapped, restored, v4)
        assert restored.read_bytes() == original.read_bytes()
        print("Custom HEX round trip matched, including the executable and checksums")
        test_serial(work, keys, items)


if __name__ == "__main__":
    main()
