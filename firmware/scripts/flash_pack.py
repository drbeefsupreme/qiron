"""Build the QYRON flash movie bank with Python 3 alone, on the Pi or at compile time."""

import argparse
import hashlib
import json
import struct
import subprocess
import tempfile
from pathlib import Path


def frames(data):
    width, height, flags = struct.unpack_from("<HHB", data, 6)
    pos = 13 + (3 << ((flags & 7) + 1) if flags & 128 else 0)
    header = data[:pos]
    control = b""
    while data[pos] != 0x3B:
        start = pos
        kind = data[pos]
        if kind == 0x21:
            pos += 2
        elif kind == 0x2C:
            x, y, w, h, flags = struct.unpack_from("<4HB", data, pos + 1)
            if (x, y, w, h) != (0, 0, width, height):
                raise ValueError("Film must contain independent full-canvas frames")
            pos += 11 + (3 << ((flags & 7) + 1) if flags & 128 else 0)
        else:
            raise ValueError("Unknown GIF block")
        while data[pos]:
            pos += 1 + data[pos]
        pos += 1
        if kind == 0x2C:
            delay = struct.unpack_from("<H", control, 4)[0] * 10
            yield header, control + data[start:pos], start - len(control), delay
            control = b""
        elif data[start + 1] == 0xF9:
            control = data[start:pos]


# One fixed, linker-allocated section. Its offsets stay valid across selections.
# Layout must match flash_library.h and films::Frame.
MAGIC = b"QIRON-MOVIES-V1!"
END = b"QIRON-END-V1!!!!"
LIMIT = 7_920_000
SLOTS = 128
DIRECTORY = struct.Struct("<IIHHII")
FRAME = struct.Struct("<IIII")
WINDOW = 20480


def catalog(assets):
    art = assets / "math"
    return (
        {item["key"]: item for item in json.loads((art / "catalog.json").read_text())},
        json.loads((art / "shoot.json").read_text()),
    )


def select(items, plan, choice, extra=(), swaps=()):
    # Retain the whole portrait library, the mixer backgrounds and the blackout.
    want = {
        k for k, item in items.items() if item["group"] in ("Overlays", "Portraits")
    }
    want.update(("black", "knot"))
    fixed = want.copy()
    if choice == "v4":
        for _, _, shots in plan["scenes"]:
            want.update(shots)
    if choice != "custom":
        if choice not in plan["packs"]:
            raise ValueError(f"Unknown pack {choice}. Use list to see the choices.")
        want.update(plan["packs"][choice])
    elif not extra:
        raise ValueError("Give custom at least one shot key.")
    want.update(extra)
    for old, new in swaps:
        if old not in want or old in fixed:
            raise ValueError(f"{old} is not a swappable shot in this set.")
        if new not in items or new in want:
            raise ValueError(f"Choose a new shot from the catalog instead of {new}.")
        want.remove(old)
        want.add(new)
    unknown = want - set(items)
    if unknown:
        raise ValueError("Unknown shot: " + ", ".join(sorted(unknown)))
    pending = list(want)
    while pending:
        for k in items[pending.pop()].get("layers", []):
            if k not in want:
                want.add(k)
                pending.append(k)
    for old, _ in swaps:
        if old in want:
            raise ValueError(f"{old} is still required by this selection.")
    return [k for k in items if k in want]


def pack(assets, choice="v4", extra=(), swaps=()):
    items, plan = catalog(assets)
    keys = select(items, plan, choice, extra, swaps)
    files = [(4, assets / "dr-beef.gif", 96)]
    files.extend((items[k]["id"], assets / "math" / (k + ".gif"), 128) for k in keys)
    data = bytearray(MAGIC) + bytearray(SLOTS * DIRECTORY.size)
    # Each GIF only needs a single copy of its global colour table. Index the
    # independent compressed image blocks in place, preserving all frame times.
    seen = set()
    for widget, file, width in files:
        gif = file.read_bytes()
        if gif[:3] != b"GIF" or gif[6:10] != bytes([width, 0, 96, 0]):
            raise ValueError(f"Bad dimensions in {file}")
        if not 0 <= widget < SLOTS or widget in seen:
            raise ValueError(f"Invalid film ID {widget}")
        seen.add(widget)
        base = len(data)
        table = bytearray()
        elapsed = 0
        data.extend(gif)
        for header, body, offset, delay in frames(gif):
            if gif[offset : offset + len(body)] != body or not delay:
                raise ValueError(f"Invalid frame in {file}")
            if len(header) + len(body) + 1 > WINDOW:
                raise ValueError(f"Frame exceeds decoder buffer in {file}")
            elapsed += delay
            table.extend(FRAME.pack(offset, len(body), elapsed, 0))
        if not elapsed:
            raise ValueError(f"No frames in {file}")
        data.extend(bytes(-len(data) % 4))
        DIRECTORY.pack_into(
            data,
            len(MAGIC) + widget * DIRECTORY.size,
            base,
            len(data),
            len(table) // FRAME.size,
            width,
            elapsed,
            len(header),
        )
        data.extend(table)
    used = len(data) + len(END)
    if used > LIMIT:
        raise ValueError(
            f"Selection needs {used:,} bytes. Remove at least {used - LIMIT:,} bytes before flashing."
        )
    data.extend(b"\xff" * (LIMIT - used))
    data.extend(END)
    return data, keys, used


def replace_bank(original, target, data):
    """Rewrite only Intel HEX data records inside the reserved, aligned media section."""
    if len(data) != LIMIT or not data.startswith(MAGIC) or not data.endswith(END):
        raise ValueError("Invalid movie bank")
    high = pos = 0
    start = None
    eof = False
    with original.open("rb") as source, target.open("wb") as out:
        for line in source:
            if eof or not line.startswith(b":"):
                raise ValueError("Bad HEX record")
            raw = bytes.fromhex(line[1:].decode())
            size, low, code = struct.unpack_from(">BHB", raw)
            if sum(raw) & 255 or size + 5 != len(raw):
                raise ValueError("Bad HEX checksum or record length")
            payload = raw[4:-1]
            if code == 4:
                high = int.from_bytes(payload, "big") << 16
            elif code == 0:
                addr = high + low
                if payload == MAGIC:
                    if (
                        start is not None
                        or addr < 0x60001400
                        or addr + LIMIT > 0x607C0000
                    ):
                        raise ValueError("Unexpected bank address")
                    start = addr
                if start is not None and pos < LIMIT:
                    if addr != start + pos or pos + size > LIMIT:
                        raise ValueError("Non-contiguous movie section")
                    if pos + size == LIMIT and payload != END:
                        raise ValueError("Missing movie trailer")
                    record = raw[:4] + data[pos : pos + size]
                    pos += size
                    line = (
                        b":"
                        + record.hex().upper().encode()
                        + b"%02X\r\n" % (-sum(record) & 255)
                    )
            elif code == 1:
                eof = True
            elif code != 5:
                raise ValueError("Unexpected HEX record type")
            out.write(line)
    if not eof or pos != LIMIT:
        raise ValueError("Expected the matching Mathpocalypse flash firmware")


def main():
    cli = argparse.ArgumentParser(
        allow_abbrev=False,
        description="Select full-speed QYRON layers on the Pi. The default is a size check.",
    )
    cli.add_argument(
        "pack",
        nargs="?",
        default="v4",
        help="list, v4, topology, analysis, algebra, numbers, geometry or custom",
    )
    cli.add_argument("shots", nargs="*", help="additional shot keys")
    cli.add_argument(
        "--swap",
        nargs=2,
        action="append",
        default=[],
        metavar=("OLD", "NEW"),
        help="replace one shot in a set, repeat as needed",
    )
    cli.add_argument(
        "--flash",
        action="store_true",
        help="write the selected image to the attached Teensy 4.1",
    )
    cli.add_argument("--output", type=Path, help="save a new HEX without programming")
    args = cli.parse_args()
    script = Path(__file__).resolve()
    pi = script.parent.parent
    assets = pi / "lib/qiron-0.1.0/priv/static"
    if not assets.exists():
        assets = script.parents[2] / "priv/static"
    items, plan = catalog(assets)
    if args.pack == "list":
        print("Packs:", ", ".join(plan["packs"]))
        for k, item in items.items():
            size = (assets / "math" / (k + ".gif")).stat().st_size
            print(f"{k:14} {size / 1024:6.1f} KiB   {item['name']}")
        return
    try:
        data, keys, used = pack(assets, args.pack, args.shots, args.swap)
        scenes = [k for k in keys if items[k]["group"] != "Overlays"]
        print(
            f"{len(scenes)} scenes plus Dr. Beef and overlays. {used:,} / {LIMIT:,} bytes. {LIMIT - used:,} spare."
        )
        print(" ".join(scenes))
        if not args.flash and not args.output:
            return
        base = pi / "hardware/qyron-mathflash.hex"
        if base.exists():
            expected = base.with_suffix(".hex.sha256").read_text().split()[0]
            if hashlib.sha256(base.read_bytes()).hexdigest() != expected:
                raise ValueError(
                    "Firmware checksum failed. Extract a fresh copy of the kit."
                )
        else:
            base = pi / ".pio/build/mathflash/firmware.hex"
        if args.output and (args.output.exists() or args.flash):
            cli.error("Choose a fresh output path without --flash.")
        with tempfile.TemporaryDirectory() as d:
            temp = Path(d) / "selected.hex"
            if (
                args.pack == "v4"
                and not args.shots
                and not args.swap
                and base.parent.name == "hardware"
            ):
                # The included image is ready to program, including on a clean Pi.
                image = base
            else:
                replace_bank(base, temp, data)
                image = temp
            if args.output:
                with args.output.open("xb") as result:
                    result.write(image.read_bytes())
                return
            loader = pi / "hardware/loader/teensy_loader_cli"
            if not loader.is_file():
                cli.error("Use the packaged Pi kit for --flash.")
            print(
                "Stop the booth. Press the Teensy 4.1 Program button once when the loader is waiting.",
                flush=True,
            )
            subprocess.run(
                [str(loader), "--mcu=TEENSY41", "-w", "-v", str(image)], check=True
            )
    except (ValueError, IndexError, struct.error, OSError) as exc:
        cli.error(str(exc))
    except subprocess.CalledProcessError as exc:
        raise SystemExit(exc.returncode)


if __name__ == "__main__":
    main()
