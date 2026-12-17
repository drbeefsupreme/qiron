from pathlib import Path
import struct
import json

Import("env")


def frames(data):
    width, height, flags = struct.unpack_from("<HHB", data, 6)
    pos = 13 + (3 << ((flags & 7) + 1) if flags & 128 else 0)
    header = data[:pos]
    control = b""
    while data[pos] != 0x3b:
        start = pos
        kind = data[pos]
        if kind == 0x21:
            pos += 2
        elif kind == 0x2c:
            x, y, w, h, flags = struct.unpack_from("<4HB", data, pos + 1)
            if (x, y, w, h) != (0, 0, width, height):
                raise ValueError("Film must contain independent full-canvas frames")
            pos += 11 + (3 << ((flags & 7) + 1) if flags & 128 else 0)
        else:
            raise ValueError("Unknown GIF block")
        while data[pos]:
            pos += 1 + data[pos]
        pos += 1
        if kind == 0x2c:
            delay = struct.unpack_from("<H", control, 4)[0] * 10
            yield header, control + data[start:pos], start - len(control), delay
            control = b""
        elif data[start+1] == 0xf9:
            control = data[start:pos]


def checksum(data):
    # FNV-1a. Reject stale, truncated or mismatched card frames before decoding.
    value = 2166136261
    for byte in data:
        value = ((value ^ byte) * 16777619) & 0xffffffff
    return value


assets = Path(env.subst("$PROJECT_DIR")).parent / "priv/static"
output = Path(env.subst("$BUILD_DIR")) / "films"
output.mkdir(parents=True, exist_ok=True)
lines = ["#pragma once"]
films = [(2, "intro", "telethon.gif", 128), (3, "crow", "dr-crow.gif", 96),
         (4, "beef", "dr-beef.gif", 96), (5, "peter", "peter-thiel.gif", 96),
         (6, "santa", "santa.gif", 96), (18, "snake", "solid-snake.gif", 96),
         (19, "daniel", "daniel.gif", 96),
         (22, "buffett", "warren-buffett.gif", 96)]
bank = json.loads((assets / "math/catalog.json").read_text(encoding="utf8"))
if sorted(item["id"] for item in bank) != list(range(32, 32 + len(bank))):
    raise ValueError("Math film IDs must fill the range starting at 32")
lines.append(f"static_assert(display::widgetCount == {32 + len(bank)}, \"Update the widget range\");")
for item in bank:
    films.append((item["id"], f'math{item["id"]}', f'math/{item["key"]}.gif', 128))

on_card = {i["id"] for i in bank if "renderer" in i}

for widget, name, file, width in films:
    gif = (assets / file).read_bytes()
    if gif[:3] != b"GIF" or gif[6:10] != bytes([width, 0, 96, 0]):
        raise ValueError(f"Expected {width}x96 GIF for {file}")
    packed = bytearray()
    table = []
    index = []
    elapsed = 0
    # Full-speed compositing reads the same GIF as the stock SD player.
    # Keep a sparse animation in flash to use when the card file is absent.
    for header, body, offset, delay in frames(gif):
        if widget in on_card:
            if gif[offset:offset+len(body)] != body:
                raise ValueError(f"Expected adjacent control and image blocks in {file}")
            if len(header) + len(body) + 1 > 20480:
                raise ValueError(f"Card frame exceeds the film buffer in {file}")
            index.append(f"{{{offset},{len(body)},{elapsed+delay},{checksum(body)}u}}")
        if widget not in on_card or elapsed + delay > len(table) * 400:
            frame = header + body + b";"
            table.append((len(packed), len(frame), elapsed))
            packed.extend(frame)
        elapsed += delay
    if not elapsed:
        raise ValueError(f"Missing frame duration in {file}")
    lines.append(f"const uint8_t {name}Bytes[] PROGMEM = {{")
    for offset in range(0, len(packed), 32):
        lines.append(",".join(map(str, packed[offset:offset + 32])) + ",")
    ends = [row[2] for row in table[1:]] + [elapsed]
    flash = [f"{{{pos},{size},{end}}}" for (pos, size, _), end in zip(table, ends)]
    lines.extend(["};", f"const films::Frame {name}Frames[] PROGMEM = {{", ",".join(flash), "};"])
    prefix = name + ("Backup" if index else "Film")
    lines.append(f"constexpr films::Film {prefix}{{{name}Bytes,{name}Frames,{len(table)},{width},{elapsed}}};")
    if index:
        lines.extend([f"const films::Frame {name}Index[] PROGMEM = {{", ",".join(index), "};"])
        lines.append(f'constexpr films::Film {name}Film{{{name}Bytes,{name}Index,{len(index)},'
                     f'{width},{elapsed},"/gifs/{file}",{len(header)},&{prefix}}};')
lines.append("constexpr films::Film filmLibrary[] = {" + ",".join(name+"Film" for _,name,_,_ in films) + "};")
slots = {widget: i for i, (widget, _, _, _) in enumerate(films)}
lines.append("inline int filmSlot(uint8_t id) {")
lines.append("    static constexpr int16_t slots[] = {" +
             ",".join(str(slots.get(widget, -1)) for widget in range(max(slots)+1)) + "};")
lines.append("    return id < sizeof(slots) / sizeof(slots[0]) ? slots[id] : -1;")
lines.append("}")
header = output / "film_assets.h"
source = "\n".join(lines)
if not header.exists() or header.read_text() != source:
    header.write_text(source)
env.Append(CPPPATH=[str(output)])

photo_file = assets.parents[1] / "art/splice-photos.rgb565"
photos = photo_file.read_bytes()
if len(photos) != 2 * 128 * 96 * 2:
    raise ValueError("Expected two 128x96 little-endian RGB565 splice frames")
rows = ["#pragma once", "const uint16_t splicePhotos[] PROGMEM = {"]
for offset in range(0, len(photos), 64):
    rows.append(",".join(map(str, struct.unpack_from("<32H", photos, offset))) + ",")
rows.append("};")
header = output / "splice_assets.h"
source = "\n".join(rows)
if not header.exists() or header.read_text() != source:
    header.write_text(source)
