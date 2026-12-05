from math import sin, tau
from pathlib import Path

from PIL import Image, ImageDraw

from pixel_gif import write_loop


COLORS = {
    "clear": "000000", "ink": "0d0b10", "cloth": "1d1c24", "fold": "312f3c",
    "moss": "1d5420", "slime": "4cab2a", "lime": "9fe83a", "glow": "e6ff8e",
    "hair": "24170f", "brown": "45291b", "shade": "a46d60", "skin": "d9a08c",
    "flesh": "eebda6", "light": "fbe0cf", "lip": "a35a64", "pink": "cf8a90",
    "rust": "5a2812", "ginger": "98461c", "copper": "c96a2c", "straw": "e6a058",
    "frost": "dcc8b4", "bronze": "5c3a06", "brass": "a6720e", "gold": "e0b22a",
    "shine": "fff09a", "white": "fffef4", "lens": "0a111b", "smoke": "1e2f45",
    "pump": "39ff7a", "dump": "ff4c55", "stubble": "9a7464", "glass": "4a6d8e",
}
INDEX = {name: i for i, name in enumerate(COLORS)}
PALETTE = bytes.fromhex("".join(COLORS.values()))
LOOP = 100


def wave(tick, period, phase=0.0):
    return sin(tau * (tick / period + phase))


def frame(tick):
    image = Image.new("P", (96, 96))
    image.putpalette(PALETTE)
    pen = ImageDraw.Draw(image)
    pixels = image.load()

    def pts(s, dx=0, dy=0):
        v = list(map(int, s.split()))
        return [(x + dx, y + dy) for x, y in zip(v[::2], v[1::2])]

    def area(c, s, dx=0, dy=0):
        pen.polygon(pts(s, dx, dy), fill=INDEX[c])

    def line(c, s, dx=0, dy=0):
        pen.line(pts(s, dx, dy), fill=INDEX[c])

    def dot(c, x, y):
        if 0 <= x < 96 and 0 <= y < 96:
            pixels[x, y] = INDEX[c]

    def mask(s, dx=0, dy=0):
        m = Image.new("1", (96, 96))
        ImageDraw.Draw(m).polygon(pts(s, dx, dy), fill=1)
        return m.load()

    def inside(m, x, y):
        return 0 <= x < 96 and 0 <= y < 96 and m[x, y]

    def star(x, y, size):
        dot("white", x, y)
        for i in range(1, size + 1):
            c = "shine" if i == size else "white"
            for dx, dy in [(i, 0), (-i, 0), (0, i), (0, -i)]:
                dot(c, x + dx, y + dy)

    sniff = {54: 1, 55: 2, 56: 2, 57: 1, 59: 1, 60: 2, 61: 1}.get(tick, 0)
    lift = 1 if sniff == 2 else 0
    purse = {48: 1, 49: 2, 50: 2, 51: 3, 52: 3, 53: 3, 54: 3, 55: 3, 56: 3, 57: 3,
             58: 3, 59: 3, 60: 3, 61: 3, 62: 3, 63: 2, 64: 2, 65: 1, 66: 1}.get(tick, 0)

    area("ink", "0 95 1 88 10 82 24 78 36 76 62 76 76 79 88 83 95 89 95 95")
    area("cloth", "1 95 2 89 11 83 24 80 34 78 40 82 36 95")
    area("cloth", "66 80 76 81 87 85 94 90 94 95 70 95")
    line("fold", "4 89 12 84 22 81")
    line("fold", "72 83 82 85 90 89")
    line("fold", "8 95 12 91")

    curl = round(wave(tick, 50) * 1)
    area("ink", "14 38 29 34 31 60 32 74 27 75 24 70 20 72 19 66 13 68 15 60 10 60 14 52 9 50 13 44")
    area("hair", "16 40 28 36 29 58 30 72 27 72 25 66 21 68 21 62 15 64 17 57 12 57 16 51 12 48 15 44")
    area("brown", "18 44 22 41 21 48 24 54 22 60 20 54 18 50")
    area("brown", "24 60 27 58 28 68 26 70")
    line("brown", f"{13+curl} 56 16 53 18 48")
    line("brown", f"{16+curl} 64 19 60 20 56")
    area("ink", "72 30 79 32 81 44 76 49")
    area("hair", "73 32 78 34 79 42 76 46")
    line("brown", "75 35 77 41")

    area("ink", "30 60 34 80 42 86 58 86 68 80 72 60")
    area("shade", "32 62 36 79 42 84 46 84 42 74 38 64")
    area("skin", "38 64 42 74 47 84 58 84 66 79 70 62")
    area("ink", "35 76 42 83 58 84 66 78 68 81 60 88 42 88")
    line("shade", "44 82 56 82")

    area("ink", "25 38 30 28 46 24 66 23 77 27 82 34 82 46 79 56 73 65 64 71 48 72 38 68 31 61 26 52")
    area("skin", "27 38 31 30 46 26 66 25 76 29 80 35 80 46 77 56 71 64 63 69 48 70 39 66 32 60 28 51")
    area("shade", "27 38 31 30 37 29 33 40 32 52 35 60 39 66 32 60 28 51")
    area("flesh", "60 50 68 49 77 47 78 53 74 60 67 62 62 57")
    area("flesh", "36 50 45 50 47 55 43 59 38 57")
    area("light", "67 50 73 49 75 53 71 56 67 55")
    line("light", "39 52 42 52")
    area("ink", "21 43 27 41 30 48 29 57 25 59 21 54")
    area("shade", "22 44 27 43 29 49 28 56 25 57 22 53")
    area("skin", "24 46 27 46 27 53 25 54 24 51")
    line("brown", "23 47 23 52")
    line("light", "25 47 26 47")

    cheeks = [mask("31 55 37 52 45 57 46 66 40 67 33 60"),
              mask("63 62 69 58 77 54 74 61 68 66 64 66")]
    for y in range(50, 72):
        for x in range(28, 80):
            if any(inside(m, x, y) for m in cheeks) and (x * 2654435761 ^ y * 40503) % 97 < 14:
                dot("stubble", x, y)

    sway = [round(wave(tick, 25, k * 0.11) * 1.3) for k in range(10)]
    edge = [(41, 62), (38, 67), (38, 74), (40 + sway[1], 80), (43 + sway[2], 86), (47 + sway[3], 90),
            (52 + sway[4], 93), (55 + sway[5], 95), (59 + sway[5], 95), (63 + sway[4], 92), (68 + sway[3], 87),
            (71 + sway[2], 80), (74 + sway[1], 73), (74, 65), (71, 60), (64, 63), (59, 64), (54, 64),
            (49, 64), (45, 62)]
    outline = " ".join(f"{x} {y}" for x, y in edge)
    area("ink", outline)
    inset = [(x + (1 if x < 56 else -1), y - (1 if y > 90 else 0)) for x, y in edge]
    beard_s = " ".join(f"{x} {y}" for x, y in inset)
    area("ginger", beard_s)
    beard = mask(beard_s)
    for y in range(60, 96):
        depth = max(0.0, (y - 64) / 31)
        bend = wave(tick, 25, 0.25 - depth * 0.4) * depth * depth * 2.2
        center = 56.5 + bend
        row = [x for x in range(34, 80) if inside(beard, x, y)]
        if not row:
            continue
        left, right = row[0], row[-1]
        half = max(1.0, (right - left) / 2)
        for x in row:
            u = (x - center) / half
            n = ((x * 73856093) ^ (y // 3 * 19349663)) % 7
            k = int((u + 1.1) * 5.5 + (n == 0) - (n == 1))
            c = ("rust", "ginger", "rust", "ginger", "copper", "ginger", "copper", "straw", "copper", "straw", "copper", "ginger", "rust")[max(0, min(12, k))]
            if y < 67 and c == "straw":
                c = "copper"
            if y >= 88 and (x * 3 + y * 5) % 4 == 0:
                c = "frost"
            elif y >= 85 and (x * 3 + y * 5) % 7 == 0:
                c = "frost"
            if x == left or x == right:
                c = "rust"
            dot(c, x, y)
    strays = [(41, 82, -1), (72, 80, 1), (49, 92, -1), (64, 91, 1), (38, 72, -1), (74, 70, 1), (57, 94, 0), (45, 88, -1)]
    for k, (x0, y0, dirx) in enumerate(strays):
        s = wave(tick, 25, k * 0.17 + 0.3)
        x1 = x0 + dirx * 2 + round(s * 1.6)
        y1 = y0 + 4
        x2 = x1 + dirx + round(s)
        y2 = y1 + 2
        line("copper" if k % 2 else "straw", f"{x0} {y0} {x1} {y1}")
        if y2 < 96:
            dot("frost", x2, y2)

    for x, y in [(48, 58), (50, 57), (52, 58), (57, 58), (59, 57), (61, 58), (46, 59), (63, 59)]:
        dot("stubble", x, y)
    line("ginger", "49 59 51 58")
    line("ginger", "58 58 60 59")

    m = (0, 1, 1, 2)[purse]
    up = 1 if purse >= 2 else 0
    area("shade", f"{46+m} 60 {49+m} 59 54 59 {59-m} 59 {62-m} 60 {62-m} 65 {58-m} 67 {50+m} 67 {46+m} 65", dy=-up)
    area("lip", f"{48+m} 61 {50+m} 60 54 60 {58-m} 60 {60-m} 61", dy=-up)
    line("ink", f"{45+m} 64 {47+m} 62 {50+m} 61 {58-m} 61 {61-m} 62 {63-m} 64", dy=-up)
    area("pink", f"{48+m} 62 {58-m+1} 62 {59-m} 63 {57-m} 64 {51+m} 64 {49+m} 63", dy=-up)
    dot("light", 54, 62 - up)
    line("lip", f"{51+m} {65-up} {57-m} {65-up}")
    line("shade", "50 67 58 67")
    if purse >= 2:
        for x, y in [(49, 58), (52, 58), (56, 58), (59, 58)]:
            dot("shade", x, y)
        line("flesh", "52 66 56 66")
        dot("shade", 54, 68)

    hat = "10 46 14 34 20 26 24 18 30 10 42 5 56 4 66 7 72 12 74 20 84 22 86 27 76 30 64 30 50 30 36 34 26 38 18 44"
    area("ink", "8 48 12 34 18 25 23 16 29 8 41 3 56 2 67 5 74 11 76 19 86 21 88 28 78 32 64 32 50 32 36 36 26 40 18 47")
    area("cloth", hat)
    area("fold", "30 12 42 7 54 6 50 9 40 11 34 15")
    area("fold", "62 8 68 10 72 16 66 12")
    line("ink", "15 39 24 32 36 28 52 25 66 25 74 22")
    line("fold", "16 41 25 34 37 30 52 27 66 27 75 24")
    line("fold", "76 25 84 24")
    hatmask = mask(hat)

    splats = [
        ("24 17 28 13 33 12 36 14 34 17 30 19 27 21 24 21", [(28, 21), (31, 19)]),
        ("38 9 43 6 48 6 50 8 47 11 43 11 40 12", [(42, 11), (46, 11)]),
        ("52 10 56 7 61 6 67 8 69 11 64 11 59 12 55 13", [(56, 13), (64, 11)]),
        ("63 17 67 15 71 15 73 19 70 21 66 21", [(67, 21), (70, 21)]),
        ("12 36 15 31 19 28 23 27 23 29 20 32 17 36 14 38", [(15, 38), (20, 32)]),
        ("27 27 31 24 37 22 43 21 44 23 39 25 34 27 31 29", [(31, 29), (38, 25)]),
        ("44 17 49 15 54 16 55 18 51 20 46 20", [(47, 20), (52, 20)]),
        ("77 23 81 22 85 24 83 26 78 27", [(80, 27)]),
        ("10 42 13 38 18 39 17 42 13 44", [(13, 44)]),
        ("56 20 60 19 63 21 60 23 57 23", [(59, 23)]),
        ("26 36 30 34 34 34 32 36 28 37", [(30, 37)]),
        ("61 26 66 25 70 26 67 28 62 28", [(65, 28)]),
    ]
    for k, (shape, tails) in enumerate(splats):
        area("moss", shape, 1, 1)
        area("slime", shape)
        v = pts(shape)
        hx, hy = v[1]
        dot("lime", hx, hy + 1)
        dot("lime", hx + 1, hy + 1)
        dot("glow", hx + 1, hy + 1)
        if len(v) > 3:
            dot("lime", v[2][0] - 1, v[2][1] + 1)
        for j, (tx, ty) in enumerate(tails):
            ooze = (tick * 3 + k * 41 + j * 23) % LOOP
            length = 1 + ooze * 3 // LOOP
            for i in range(length):
                if inside(hatmask, tx, ty + i):
                    dot("slime", tx, ty + i)
            if inside(hatmask, tx, ty + length):
                dot("lime", tx, ty + length)
            if inside(hatmask, tx, ty + length + 1):
                dot("moss", tx, ty + length + 1)

    drips = [(10, 48, 0, 6), (19, 46, 37, 5), (86, 29, 64, 6)]
    for x, y, phase, reach in drips:
        t = (tick + phase) % LOOP
        if t < 72:
            length = 1 + t * reach // 72
            for j in range(length):
                dot("slime", x, y + j)
            dot("lime", x, y + length - 1)
            if length >= 3:
                dot("slime", x - 1, y + length - 1)
                dot("slime", x + 1, y + length - 1)
                dot("slime", x, y + length)
                dot("glow", x, y + length - 1)
                dot("moss", x, y + length + 1)
        else:
            f = t - 72
            dot("slime", x, y)
            if f < 3:
                dot("lime", x, y + 1)
            drop_y = y + reach + 1 + (f * f) // 2
            if drop_y < 94:
                dot("slime", x, drop_y - 1)
                dot("lime", x, drop_y)
                dot("glow", x, drop_y)
                dot("slime", x, drop_y + 1)
            elif drop_y < 140:
                spread = min(3, (drop_y - 94) // 8 + 1)
                dot("lime", x - spread, 94)
                dot("lime", x + spread, 94)
                dot("slime", x - spread + 1, 95)
                dot("slime", x + spread - 1, 95)
                if spread < 3:
                    dot("glow", x, 95)

    gy = -lift
    curl_steps = {34: 2, 35: 4, 36: 7, 37: 9, 38: 9, 39: 6, 40: -3, 41: -2, 42: -1}
    golds = []
    tips = []

    def hand(ox, top, width, finger_x, finger_w, curl_amt, bumps, thumb_left):
        h = 21
        fy = top - 19 + curl_amt
        shapes = [f"{ox} {top+5} {ox+2} {top+2} {ox+width-2} {top+2} {ox+width} {top+5} "
                  f"{ox+width+1} {top+17} {ox+width-1} {top+h} {ox+1} {top+h} {ox-1} {top+17}"]
        for bx, bw, bh in bumps:
            shapes.append(f"{bx} {top+4} {bx} {top-bh+1} {bx+1} {top-bh} {bx+bw-2} {top-bh} {bx+bw-1} {top-bh+1} {bx+bw-1} {top+4}")
        shapes.append(f"{finger_x} {top+3} {finger_x} {fy+2} {finger_x+1} {fy} {finger_x+finger_w-2} {fy} "
                      f"{finger_x+finger_w-1} {fy+2} {finger_x+finger_w-1} {top+3}")
        tx = ox - 2 if thumb_left else ox + width - 2
        shapes.append(f"{tx} {top+4} {tx+1} {top+2} {tx+3} {top+2} {tx+4} {top+10} {tx} {top+10}")
        masks = [mask(s) for s in shapes]
        gold = {(x, y) for y in range(fy - 1, top + h + 2) for x in range(ox - 3, ox + width + 4)
                if any(inside(mm, x, y) for mm in masks)}
        for x, y in gold:
            for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (1, -1), (-1, 1)]:
                if (x + dx, y + dy) not in gold:
                    dot("ink", x + dx, y + dy)
        cylinders = [(finger_x, finger_w, fy)] + [(bx, bw, top - bh) for bx, bw, bh in bumps]
        for x, y in gold:
            c = None
            for cx, cw, cy in cylinders:
                if cx <= x < cx + cw and y < top + 3:
                    p = (x - cx) / max(1, cw - 1)
                    c = "shine" if p < 0.2 else ("white" if p < 0.38 and cw > 4 else ("gold" if p < 0.62 else ("brass" if p < 0.85 else "bronze")))
                    if y == cy:
                        c = "shine" if p < 0.8 else "brass"
            if c is None:
                r = (y - top) / h
                if (x, y - 1) not in gold:
                    c = "shine"
                elif (x, y + 1) not in gold:
                    c = "bronze"
                elif (x - 1, y) not in gold:
                    c = "shine" if r < 0.6 else "gold"
                elif (x + 1, y) not in gold:
                    c = "brass"
                elif (x * 2 + y + ox) % 26 in (0, 1):
                    c = "shine"
                elif (x * 2 + y + ox) % 26 in (12, 13):
                    c = "brass"
                elif r < 0.16:
                    c = "shine"
                elif r < 0.3:
                    c = "gold"
                elif r < 0.38:
                    c = "brass"
                elif r < 0.46:
                    c = "bronze" if (x + y) % 2 else "brass"
                else:
                    c = "gold"
            dot(c, x, y)
        for i in range(4):
            cy = fy + 4 + i * 3
            if cy < top + 1:
                line("bronze", f"{finger_x+1} {cy} {finger_x+finger_w-2} {cy}")
                if i % 2:
                    line("bronze", f"{finger_x+2} {cy+1} {finger_x+finger_w-3} {cy+1}")
        line("brass", f"{finger_x+1} {fy+1} {finger_x+finger_w-2} {fy+1}")
        dot("brass", finger_x + 1, fy + 2)
        dot("brass", finger_x + finger_w - 2, fy + 2)
        for bx, bw, bh in bumps:
            line("bronze", f"{bx+1} {top-bh+3} {bx+bw-2} {top-bh+3}")
            if bh > 3:
                line("bronze", f"{bx+1} {top-bh+5} {bx+bw-2} {top-bh+5}")
        line("bronze", f"{tx+1} {top+5} {tx+2} {top+5}")
        golds.extend(gold)
        tips.append((finger_x + finger_w // 2, fy))

    hand(26, 30 + gy, 25, 37, 6, curl_steps.get(tick, 0), [(26, 6, 2), (31, 6, 4), (43, 6, 3)], True)
    hand(56, 32 + gy, 23, 66, 6, curl_steps.get(tick - 4, 0), [(59, 6, 3), (72, 6, 4)], False)

    area("ink", f"25 {37+gy} 21 {40+gy} 21 {42+gy} 26 {42+gy}")
    line("brass", f"22 {41+gy} 25 {39+gy}")
    area("ink", f"50 {40+gy} 57 {41+gy} 57 {45+gy} 50 {44+gy}")
    line("shine", f"51 {41+gy} 56 {42+gy}")
    line("bronze", f"51 {43+gy} 56 {44+gy}")

    lenses = [(30, 38 + gy, 48, 47 + gy), (60, 40 + gy, 76, 49 + gy)]
    for x0, y0, x1, y1 in lenses:
        pen.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), fill=INDEX["ink"])
        pen.rectangle((x0, y0, x1, y1), fill=INDEX["lens"])
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                d = (x - x0) - (y - y0)
                if 2 <= d < 5 or d == 7:
                    dot("smoke", x, y)
        line("smoke", f"{x0} {y0} {x1} {y0}")

    chart_on = 74 <= tick < 93 and tick not in (75, 77, 91)
    if chart_on:
        progress = tick - 74
        bars = [(6, 3, 1), (5, 2, 0), (5, 3, 1), (3, 3, 1), (4, 1, 0), (2, 2, 1), (0, 3, 1)]
        for x0, y0, x1, y1 in lenses:
            for i, (top, size, rising) in enumerate(bars):
                if i * 1.5 > progress:
                    continue
                x = x0 + 2 + i * (x1 - x0 - 3) // len(bars)
                ytop = y0 + 1 + top
                ybot = min(y1 - 1, ytop + size)
                col = "pump" if rising else "dump"
                line(col, f"{x} {max(y0, ytop-1)} {x} {min(y1, ybot+1)}")
                pen.rectangle((x - 1, ytop, x, ybot), fill=INDEX[col])
            if progress >= 11:
                star(x1 - 1, y0 + 1, 1 if progress % 2 else 0)

    sweep = tick * 4.2 - 30
    glass = {(x, y) for x0, y0, x1, y1 in lenses for y in range(y0 - 1, y1 + 2) for x in range(x0 - 1, x1 + 2)}
    for x, y in golds:
        if (x, y) in glass:
            continue
        d = x + y * 0.7 - sweep
        if 0 <= d < 1.6:
            dot("white", x, y)
        elif -2.4 <= d < 0 or 1.6 <= d < 3:
            dot("shine", x, y)
    if not chart_on:
        for x0, y0, x1, y1 in lenses:
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    d = x + y * 0.7 - (sweep - 6)
                    if 0 <= d < 2:
                        dot("glass", x, y)
                    elif d == 2 or -1 <= d < 0:
                        dot("smoke", x, y)

    ny = -sniff
    area("skin", "52 45 56 45 58 50 60 53 59 56 56 57 52 57 49 56 48 53 51 50", dy=ny)
    line("shade", "51 46 50 50 48 53", dy=ny)
    line("shade", "57 46 58 49", dy=ny)
    area("shade", "49 54 51 53 53 55 55 55 57 53 59 54 59 56 56 57 52 57 49 56", dy=ny)
    area("flesh", "54 47 57 50 58 53 56 54 54 52", dy=ny)
    dot("light", 57, 52 + ny)
    dot("light", 56, 51 + ny)
    dot("light", 55, 50 + ny)
    flare = 1 if sniff == 2 else 0
    line("ink", f"{50-flare} 56 52 56", dy=ny)
    line("ink", f"57 56 {59+flare} 56", dy=ny)
    dot("ink", 54, 57 + ny)
    if sniff:
        line("shade", f"46 {54+ny} 47 {52+ny}")
        line("shade", f"62 {53+ny} 63 {51+ny}")
    if sniff == 2:
        dot("light", 44, 51 + ny)
        dot("light", 65, 50 + ny)

    for x, y in tips:
        if 40 <= tick <= 43 and x < 50:
            star(x, y - 2, 2 if tick < 42 else 1)
        if 44 <= tick <= 47 and x > 50:
            star(x, y - 2, 2 if tick < 46 else 1)
    if tick in (20, 21, 22):
        star(28, 33 + gy, 1 if tick != 21 else 2)
    if tick in (8, 9):
        star(78, 51 + gy, 1)

    return image


if __name__ == "__main__":
    write_loop(Path(__file__).resolve().parents[1] / "priv/static/daniel.gif", frame)
