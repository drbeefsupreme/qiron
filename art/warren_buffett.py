from pathlib import Path

from PIL import Image, ImageDraw

from pixel_gif import write_loop


COLORS = {
    "clear": "000000", "ink": "12141c", "navy": "1d2738", "suit": "2c3a52",
    "lapel": "3f5070", "shirt": "e8e4da", "crease": "a9a69f", "tie": "9a2131",
    "knot": "c43a45", "umber": "7a4a3c", "shade": "b27a62", "skin": "d9a184",
    "warm": "ecbc9e", "blush": "d27f73", "snow": "f2f0ea", "silver": "bdbcb8",
    "pewter": "86878a", "brow": "5b5856", "frame": "0c0c10", "glass": "354554",
    "glint": "ffffff", "eye": "f1ece2", "iris": "3a2e2a", "mouth": "4a1c22",
    "teeth": "f6f1e4", "lip": "b65e5a", "can": "c8102e", "wine": "6e0a1e",
    "tin": "d9dde2", "green": "35e05a", "red": "ff4b4b", "gold": "f2c14e",
}
INDEX = {name: i for i, name in enumerate(COLORS)}
PALETTE = bytes.fromhex("".join(COLORS.values()))

DIGITS = {
    "0": ("111", "101", "101", "101", "111"), "1": ("010", "110", "010", "010", "111"),
    "2": ("111", "001", "111", "100", "111"), "3": ("111", "001", "011", "001", "111"),
    "4": ("101", "101", "111", "001", "001"), "5": ("111", "100", "111", "001", "111"),
    "6": ("111", "100", "111", "101", "111"), "7": ("111", "001", "010", "010", "010"),
    "8": ("111", "101", "111", "101", "111"), "9": ("111", "101", "111", "001", "111"),
    "$": ("011", "110", "010", "011", "110"), ",": ("000", "000", "000", "010", "100"),
    " ": ("000", "000", "000", "000", "000"), "^": ("010", "111", "000", "000", "000"),
    "B": ("110", "101", "110", "101", "110"), "R": ("110", "101", "110", "101", "101"),
    "K": ("101", "110", "100", "110", "101"), "A": ("010", "101", "111", "101", "101"),
    ".": ("000", "000", "000", "000", "010"),
}
TICKER = "BRK.A $741,250 ^ "
LENSES = ((31, 33, 46, 43), (50, 33, 65, 43))
CANDLES = ((1, 6, 4, 8, "green"), (4, 5, 2, 7, "red"), (7, 3, 1, 5, "green"), (10, 1, 0, 3, "green"), (13, 2, 1, 4, "red"))


def mask(sprite):
    return Image.frombytes("L", sprite.size, bytes(255 if v else 0 for v in sprite.tobytes()))


def coke(tick):
    im = Image.new("P", (20, 48))
    im.putpalette(PALETTE)
    pen = ImageDraw.Draw(im)

    def fill(color, *coords):
        pen.polygon(list(coords), fill=INDEX[color])

    def stroke(color, *coords):
        pen.line(list(coords), fill=INDEX[color])

    pen.rectangle((4, 0, 14, 17), fill=INDEX["ink"])
    pen.rectangle((5, 1, 13, 16), fill=INDEX["can"])
    pen.rectangle((5, 1, 13, 2), fill=INDEX["tin"])
    stroke("pewter", (6, 1), (12, 1))
    stroke("wine", (12, 3), (12, 15))
    stroke("wine", (13, 3), (13, 15))
    stroke("snow", (5, 9), (7, 7), (9, 8), (11, 6), (13, 7))
    stroke("wine", (6, 11), (10, 10))
    stroke("tin", (5, 16), (13, 16))
    g = (tick - 18) // 2 if 18 <= tick < 34 else 0
    pen.point((6, 3 + g), fill=INDEX["glint"])
    pen.point((6, 4 + g), fill=INDEX["glint"])
    pen.point((7, 3 + g), fill=INDEX["tin"])
    flex = 1 if tick in (24, 25, 26, 27) else 0
    fill("ink", (2, 8), (12, 7), (15, 9), (16, 17), (15, 26), (3, 26), (1, 17))
    fill("skin", (3, 9), (11, 8), (14, 10), (15, 17), (14, 25), (4, 25), (2, 17))
    for k in range(4):
        stroke("shade", (3 - flex, 11 + k * 3), (9, 11 + k * 3))
        pen.point((2 - flex, 10 + k * 3), fill=INDEX["ink"])
    fill("warm", (12, 9), (14, 11), (14, 14), (12, 13))
    stroke("umber", (11, 15), (14, 16))
    pen.point((13, 9), fill=INDEX["blush"])
    pen.rectangle((2, 24, 16, 28), fill=INDEX["shirt"])
    stroke("crease", (2, 28), (16, 28))
    pen.point((14, 26), fill=INDEX["silver"])
    fill("ink", (1, 29), (17, 29), (19, 47), (0, 47))
    fill("suit", (2, 29), (16, 29), (18, 47), (1, 47))
    stroke("lapel", (13, 30), (15, 46))
    return im


def frame(tick):
    im = Image.new("P", (96, 96))
    im.putpalette(PALETTE)
    pen = ImageDraw.Draw(im)

    def fill(color, *coords):
        pen.polygon(list(coords), fill=INDEX[color])

    def stroke(color, *coords):
        pen.line(list(coords), fill=INDEX[color])

    def dot(color, *coords):
        for xy in coords:
            pen.point(xy, fill=INDEX[color])

    sip = 18 <= tick < 34
    wink = 60 <= tick < 68
    blink = tick in (8, 9, 94)
    waggle = (0, -1, -2, -1, 0, -1, -2, -1, 0)[(tick - 42) // 2] if 42 <= tick < 60 else 0
    grin = 58 <= tick < 72

    fill("ink", (0, 95), (2, 86), (10, 78), (26, 71), (36, 66), (60, 66), (70, 71), (86, 78), (94, 86), (95, 95))
    fill("suit", (2, 95), (4, 87), (12, 80), (27, 73), (37, 68), (59, 68), (69, 73), (84, 80), (92, 87), (94, 95))
    fill("navy", (2, 95), (5, 88), (11, 84), (16, 95))
    fill("navy", (94, 95), (91, 88), (85, 84), (80, 95))
    fill("shirt", (36, 68), (48, 76), (60, 68), (62, 72), (57, 95), (39, 95), (34, 72))
    fill("crease", (36, 70), (44, 76), (38, 77))
    fill("crease", (60, 70), (52, 76), (58, 77))
    fill("lapel", (34, 70), (39, 78), (36, 81), (43, 95), (30, 95), (24, 82), (28, 74))
    fill("lapel", (62, 70), (57, 78), (60, 81), (53, 95), (66, 95), (72, 82), (68, 74))
    stroke("ink", (34, 70), (39, 78), (36, 81), (43, 95))
    stroke("ink", (62, 70), (57, 78), (60, 81), (53, 95))
    fill("shirt", (35, 67), (44, 72), (40, 78), (33, 70))
    fill("shirt", (61, 67), (52, 72), (56, 78), (63, 70))
    stroke("crease", (35, 68), (40, 77))
    stroke("crease", (61, 68), (56, 77))
    fill("knot", (45, 72), (51, 72), (50, 77), (46, 77))
    stroke("tie", (45, 77), (50, 77))
    fill("tie", (46, 77), (50, 77), (52, 90), (48, 95), (44, 90))
    stroke("knot", (48, 79), (49, 88))
    dot("wine", (47, 82), (49, 85), (46, 88), (50, 91))
    dot("silver", (27, 80), (69, 80))

    fill("shade", (38, 60), (58, 60), (59, 70), (48, 74), (37, 70))
    stroke("umber", (40, 66), (48, 70), (56, 66))

    pen.ellipse((23, 33, 31, 50), fill=INDEX["shade"], outline=INDEX["ink"])
    pen.ellipse((65, 33, 73, 50), fill=INDEX["shade"], outline=INDEX["ink"])
    stroke("umber", (26, 37), (25, 42), (27, 47))
    stroke("umber", (70, 37), (71, 42), (69, 47))
    dot("blush", (27, 39), (69, 39))

    fill("ink", (28, 22), (32, 13), (40, 8), (56, 8), (64, 13), (68, 22), (70, 36), (70, 48), (68, 56), (63, 63), (55, 68), (41, 68), (33, 63), (28, 56), (26, 48), (26, 36))
    fill("skin", (29, 23), (33, 14), (41, 9), (55, 9), (63, 14), (67, 23), (69, 36), (69, 48), (67, 55), (62, 62), (54, 67), (42, 67), (34, 62), (29, 55), (27, 48), (27, 36))
    fill("shade", (27, 42), (30, 46), (31, 53), (35, 59), (41, 63), (44, 67), (34, 62), (29, 55), (27, 48))
    fill("shade", (69, 42), (66, 46), (65, 53), (61, 59), (55, 63), (52, 67), (62, 62), (67, 55), (69, 48))
    stroke("umber", (33, 57), (36, 61), (40, 64))
    stroke("umber", (63, 57), (60, 61), (56, 64))
    fill("warm", (36, 15), (44, 11), (54, 11), (60, 15), (55, 19), (44, 19))
    stroke("shade", (38, 22), (47, 21), (58, 22))
    stroke("shade", (40, 25), (48, 24), (56, 25))
    fill("blush", (31, 46), (36, 45), (38, 50), (33, 52))
    fill("blush", (65, 46), (60, 45), (58, 50), (63, 52))

    fill("snow", (27, 32), (27, 22), (31, 15), (34, 13), (32, 20), (30, 27), (29, 34))
    fill("snow", (69, 32), (69, 22), (65, 15), (62, 13), (64, 20), (66, 27), (67, 34))
    fill("silver", (27, 30), (28, 24), (30, 19), (30, 27), (29, 33))
    fill("silver", (69, 30), (68, 24), (66, 19), (66, 27), (67, 33))
    fill("snow", (33, 12), (40, 8), (50, 7), (58, 9), (63, 13), (56, 11), (48, 10), (40, 11), (35, 14))
    stroke("silver", (36, 11), (44, 9), (52, 9), (60, 11))
    stroke("snow", (39, 10), (46, 8), (55, 9))
    for (x0, y0), (x1, y1) in ((36, 13), (35, 18)), ((42, 12), (40, 17)), ((49, 11), (47, 16)), ((55, 12), (54, 15)), ((60, 14), (61, 19)):
        stroke("silver", (x0, y0), (x1, y1))
    for (x0, y0), (x1, y1) in ((38, 12), (37, 15)), ((45, 11), (44, 14)), ((52, 11), (51, 13)), ((58, 13), (58, 16)):
        stroke("snow", (x0, y0), (x1, y1))
    dot("pewter", (31, 17), (65, 17), (29, 25), (67, 25), (42, 9), (54, 9))
    fill("snow", (24, 32), (28, 28), (29, 36), (26, 38))
    fill("snow", (72, 32), (68, 28), (67, 36), (70, 38))
    dot("silver", (25, 34), (71, 34))

    for side, x in ((-1, 38), (1, 58)):
        by = 28 + waggle + (2 if side < 0 and wink else 0) - (1 if side > 0 and wink else 0)
        fill("ink", (x - 9 * side, by + 3), (x - 8 * side, by - 1), (x - 3 * side, by - 3), (x + 4 * side, by - 2), (x + 9 * side, by + 1), (x + 9 * side, by + 4), (x + 2 * side, by + 2), (x - 4 * side, by + 3))
        fill("brow", (x - 8 * side, by + 2), (x - 7 * side, by - 1), (x - 3 * side, by - 2), (x + 4 * side, by - 1), (x + 8 * side, by + 1), (x + 8 * side, by + 3), (x + 2 * side, by + 1), (x - 4 * side, by + 2))
        stroke("silver", (x - 6 * side, by), (x - 2 * side, by - 1), (x + 3 * side, by))
        dot("snow", (x - 4 * side, by - 1), (x + 1 * side, by - 1), (x + 6 * side, by + 1))
        dot("pewter", (x - 7 * side, by + 2), (x + 5 * side, by + 1), (x - 1 * side, by + 1))
        dot("brow", (x - 5 * side, by - 3), (x + 2 * side, by - 3), (x + 8 * side, by - 1))
        dot("silver", (x - 2 * side, by - 4))

    left, right = LENSES
    for (x0, y0, x1, y1), closed in ((left, wink or blink), (right, blink)):
        pen.rectangle((x0, y0, x1, y1), fill=INDEX["warm"])
        cx = (x0 + x1) // 2
        if closed:
            stroke("umber", (cx - 4, y0 + 6), (cx - 1, y0 + 7), (cx + 2, y0 + 7), (cx + 4, y0 + 6))
            stroke("iris", (cx - 3, y0 + 6), (cx + 3, y0 + 6))
        else:
            pen.ellipse((cx - 4, y0 + 3, cx + 4, y0 + 7), fill=INDEX["eye"])
            look = 1 if 36 <= tick < 56 else 0
            pen.rectangle((cx - 1 + look, y0 + 3, cx + 1 + look, y0 + 7), fill=INDEX["iris"])
            dot("glint", (cx + look, y0 + 4))
            stroke("shade", (cx - 4, y0 + 2), (cx + 4, y0 + 2))
        stroke("shade", (cx - 3, y0 + 8), (cx + 3, y0 + 8))

    def glass(x0, y0, x1, y1):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if (x + y) % 2 == 0 and im.getpixel((x, y)) in (INDEX["warm"], INDEX["shade"]):
                    pen.point((x, y), fill=INDEX["warm"])

    for box in LENSES:
        glass(*box)

    if 38 <= tick < 54:
        shown = min(5, (tick - 38) // 2 + 1)
        for x0, y0, x1, y1 in LENSES:
            pen.rectangle((x0, y0, x1, y1), fill=INDEX["glass"])
            for cx, top, body, wick, color in CANDLES[:shown]:
                stroke(color, (x0 + cx, y0 + top), (x0 + cx, min(y1, y0 + top + body + wick + 2)))
                pen.rectangle((x0 + cx - 1, y0 + top + 1, x0 + cx, min(y1, y0 + top + 1 + body)), fill=INDEX[color])
    if 74 <= tick < 92:
        text = TICKER * 2
        shift = (tick - 74) * 2
        for x0, y0, x1, y1 in LENSES:
            pen.rectangle((x0, y0, x1, y1), fill=INDEX["glass"])
        for i, ch in enumerate(text):
            for row, bits in enumerate(DIGITS[ch]):
                for col, bit in enumerate(bits):
                    if bit != "1":
                        continue
                    x = 31 + i * 4 + col - shift
                    for x0, y0, x1, y1 in LENSES:
                        if x0 <= x <= x1:
                            pen.point((x, y0 + 3 + row), fill=INDEX["green" if ch not in "$" else "gold"])

    for x0, y0, x1, y1 in LENSES:
        pen.rounded_rectangle((x0 - 2, y0 - 2, x1 + 2, y1 + 2), radius=3, outline=INDEX["frame"], width=2)
        dot("frame", (x0, y1), (x1, y1))
        dot("pewter", (x0, y0 - 1), (x0 + 1, y0 - 1), (x1 - 1, y0 - 1))
    fill("frame", (47, 34), (49, 34), (49, 36), (47, 36))
    stroke("frame", (27, 34), (29, 34))
    stroke("frame", (67, 34), (69, 34))

    sweep = tick % 50
    if 2 <= sweep < 10:
        g = (sweep - 2) * 4 - 6
        for x0, y0, x1, y1 in LENSES:
            for y in range(y0, y1 + 1):
                for k, color in ((0, "glint"), (1, "glint"), (2, "tin"), (5, "tin")):
                    x = x0 + g + k + (y1 - y)
                    if x0 <= x <= x1:
                        pen.point((x, y), fill=INDEX[color])

    fill("shade", (46, 38), (50, 38), (52, 47), (54, 50), (51, 53), (45, 53), (42, 50), (44, 47))
    fill("skin", (47, 38), (49, 38), (50, 46), (49, 50), (47, 50), (46, 46))
    fill("warm", (47, 42), (48, 41), (49, 48), (47, 48))
    dot("glint", (48, 47))
    dot("umber", (45, 52), (51, 52))
    stroke("umber", (44, 50), (43, 52), (45, 53))
    stroke("umber", (52, 50), (53, 52), (51, 53))
    stroke("shade", (40, 50), (38, 54), (37, 58))
    stroke("shade", (56, 50), (58, 54), (59, 58))

    if sip:
        pen.ellipse((44, 55, 51, 60), fill=INDEX["mouth"])
        stroke("lip", (44, 56), (46, 55), (50, 55))
    else:
        if grin:
            fill("mouth", (39, 56), (47, 57), (58, 52), (56, 57), (49, 60), (43, 59))
            stroke("teeth", (41, 57), (47, 58), (56, 54))
            stroke("lip", (43, 60), (49, 61), (55, 58))
            stroke("umber", (38, 55), (39, 57))
            stroke("umber", (59, 50), (60, 54), (58, 56))
            dot("warm", (60, 49), (61, 51))
        else:
            fill("mouth", (39, 56), (57, 56), (54, 59), (48, 60), (42, 59))
            stroke("teeth", (41, 57), (55, 57))
            stroke("lip", (42, 60), (48, 61), (54, 60))
            stroke("umber", (38, 55), (39, 57))
            stroke("umber", (58, 54), (57, 56))
    stroke("shade", (44, 63), (48, 64), (52, 63))

    if 14 <= tick < 38:
        rise = {14: 26, 15: 18, 16: 11, 17: 5, 34: 5, 35: 11, 36: 18, 37: 26}.get(tick, 0)
        hand = coke(tick)
        if sip:
            hand = hand.rotate(28, resample=Image.NEAREST, expand=True)
            im.paste(hand, (44, 52), mask(hand))
        else:
            im.paste(hand, (58, 50 + rise), mask(hand))

    return im


if __name__ == "__main__":
    write_loop(Path(__file__).resolve().parents[1] / "priv/static/warren-buffett.gif", frame)
