"""Small flash-only props for the recording. Drawn in the same indexed palette as the booth."""

from functools import lru_cache
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np
from PIL import Image

INK, NIGHT, INDIGO, PURPLE, LILAC, ICE = 1, 2, 3, 4, 6, 7
PINK, RED, ORANGE, GOLD, YELLOW, PAPER, WHITE = 10, 13, 14, 15, 16, 17, 18
SEA, BLUE, CYAN, AQUA, FOAM, MINT = 19, 20, 21, 22, 23, 26


def step(t, start, end):
    u = min(1, max(0, (t - start) / (end - start)))
    return u * u * (3 - 2 * u)


def cursor(p, x, y):
    outline = [(0, 0), (0, 23), (6, 18), (10, 27), (15, 25), (11, 16), (19, 16)]
    corners = [(x + a, y + b) for a, b in outline]
    p.line(corners + [corners[0]], INK, 5)
    p.poly(corners, WHITE)


def shades(p, t):
    # Strike two medal faces. Grow a bridge while their relief turns to mirror glass.
    close = step(t, 0.10, 0.35) - step(t, 0.86, 0.99)
    mirror = step(t, 0.31, 0.48) - step(t, 0.82, 0.93)
    delta = 46 - round(18 * close)
    y = 47 + round(6 * sin(tau * t) * sin(pi * close))
    if mirror:
        p.line([(6, y - 14), (121, y - 14)], GOLD, 3)
        p.line([(52, y - 1), (64, y - 7), (76, y - 1)], YELLOW, 3)
        for side in [-1, 1]:
            p.line([(64 + side * 48, y - 11), (64 + side * 65, y - 18)], ORANGE, 5)
    for side in [-1, 1]:
        x = 64 + side * delta
        p.disc(x, y, 26, 14, 28, 2)
        p.disc(x, y - 1, 24, YELLOW, GOLD, 2)
        p.disc(x, y - 1, 21, GOLD, 28)
        for i in range(24):
            a = i * tau / 24 + side * close * 0.8
            p.disc(
                x + round(23 * cos(a)),
                y - 1 + round(23 * sin(a)),
                1,
                PAPER if i % 3 == 0 else ORANGE,
            )
        if side < 0:
            for dx, dy in [(-8, -5), (8, -5), (0, 9)]:
                p.disc(x + dx, y + dy, 7, ORANGE, 28)
                p.disc(x + dx - 1, y + dy - 2, 6, YELLOW)
                p.disc(x + dx - 3, y + dy - 4, 2, WHITE)
        else:
            p.line([(x - 17, y + 10), (x + 17, y + 10)], 28, 2)
            for dx, r in [(-9, 9), (9, 9), (0, 2)]:
                p.disc(x + dx, y + 10 - r, r, YELLOW, 28, 2)
        sweep = round((t - 0.45) * 195)
        for j in range(-21, min(22, -21 + round(43 * mirror))):
            h = int(sqrt(21**2 - j * j))
            tone = (
                NIGHT
                if j < -12
                else SEA
                if j < -4
                else BLUE
                if j < 0
                else AQUA
                if j < 3
                else PINK
                if j < 7
                else PURPLE
                if j < 12
                else NIGHT
            )
            p.line([(x - h, y + j), (x + h, y + j)], tone)
            for d, w, b in [(0, 5, FOAM), (10, 2, CYAN)]:
                v = sweep - 30 + d - j // 2
                if v <= h and v + w >= -h:
                    p.line([(x + max(-h, v), y + j), (x + min(h, v + w), y + j)], b)
        p.spark(x - 16, y - 18, 3 + round(3 * sin(t * tau * 3 + side)), WHITE)


@lru_cache
def signs():
    # Order 668, row major, MSB first, 1 = plus. Packed from the published sign data.
    # https://github.com/nreff/hadamard-search/blob/30afdda2a8ecfcc9733e26f979a1c5af36e73975/fixtures/known/hm-668/matrix.txt
    bits = Path(__file__).with_name("h668.bits").read_bytes()
    return np.unpackbits(np.frombuffer(bits, dtype="uint8")).reshape(668, 668)


@lru_cache
def square(size, extent):
    # A pixel averages a block of signs. The full-resolution window is centred on the matrix.
    s = signs()
    start = (668 - extent) // 2
    tile = Image.fromarray(
        (s[start : start + extent, start : start + extent] * 255).astype("uint8")
    )
    avg = (
        np.asarray(tile.resize((size, size), Image.Resampling.BOX)).astype(float) / 255
        - 0.5
    )
    ramp = np.array(
        [PINK, 10, 9, 8, NIGHT, SEA, BLUE, CYAN, AQUA, WHITE], dtype="uint8"
    )
    values = ramp[
        np.clip(np.floor(5 + avg * max(8, extent / size * 4)), 0, 9).astype(int)
    ]
    return Image.frombytes("P", (size, size), values.tobytes())


def hadamard(p, t):
    if t < 0.27:
        for i, row in enumerate(signs()[330:338, 330:338]):
            for j, plus in enumerate(row):
                x, y = 22 + j * 12, 6 + i * 12
                c = AQUA if plus else PINK
                p.rect(x - 4, y - 1, x + 4, y + 1, c)
                if plus:
                    p.rect(x - 1, y - 4, x + 1, y + 4, c)
    elif t < 0.69:
        extent = min(668, round(16 * pow(668 / 16, step(t, 0.27, 0.54))))
        p.im.paste(square(92, extent), (18, 2))
    else:
        size = 44 if t < 0.82 else 22
        for i in range(2 if size == 44 else 4):
            for j in range(2 if size == 44 else 4):
                p.im.paste(square(size - 1, 668), (20 + i * size, 4 + j * size))


def date_wheel(p, t):
    p.rect(4, 36, 123, 88, NIGHT, RED, 2)
    u = 27 * step(t, 0.2, 0.73)
    n = int(u)
    for j in range(2):
        i = n + j
        when = f"AUG {12 + i:02}" if i < 20 else f"SEP {i - 19:02}"
        p.text(
            when, 49 + round((j - u + n) * 46), 26, YELLOW if i == 27 else PAPER, 107
        )
    p.rect(0, 0, 127, 35, 0)
    p.text("(A MONTH", 3, 12, FOAM, 104)
    p.text("FROM NOW, SAY)", 19, 10, AQUA, 124)
    p.rect(4, 36, 123, 37, RED)
    p.rect(6, 38, 121, 40, NIGHT)
    p.rect(6, 84, 121, 86, NIGHT)
    p.rect(4, 87, 123, 88, RED)
    p.rect(4, 89, 123, 95, 0)
    for x in (17, 106):
        p.rect(x, 32, x + 4, 41, ICE)


@lru_cache
def engraving(path, cool):
    # Five inks. Move the highlights from paper to ice while keeping the eye
    # sockets, hair and outline dark. Index zero stays transparent.
    with Image.open(path) as image:
        rgb = image.convert("RGBA")
    light = np.asarray(rgb.convert("L"))
    ramp = [INK, INDIGO, BLUE, AQUA, FOAM] if cool else [INK, 28, 29, GOLD, PAPER]
    tones = np.array(ramp, dtype="uint8")[np.digitize(light, [42, 85, 133, 180])]
    tones[np.asarray(rgb.getchannel("A")) == 0] = 0
    return Image.fromarray(tones)


def faces(p, shots, i):
    for j, (path, ticks) in enumerate(shots):
        if i < ticks:
            p.im.paste(engraving(path, j >= 10), (0, 0))
            return p.im
        i -= ticks

    # Three increasingly distant views of the machine that inherits the desk.
    if i < 6:
        for x in range(36, 98, 8):
            for y in (3, 79):
                p.rect(x, y, x + 3, y + 11, GOLD)
                p.rect(y + 16, x - 16, y + 27, x - 13, GOLD)
        p.rect(30, 13, 98, 81, BLUE, FOAM, 2)
        p.rect(36, 19, 92, 75, NIGHT, CYAN, 2)
        p.disc(64, 47, 17, RED)
        p.disc(64, 47, 10, GOLD)
        p.disc(60, 43, 3, WHITE)
    elif i < 16:
        p.disc(64, 47, 44, NIGHT, CYAN, 2)
        for blade in range(7):
            theta = (blade + (i - 6) / 5) * tau / 7
            p.poly(
                [
                    (64 + round(r * cos(theta + a)), 47 + round(r * sin(theta + a)))
                    for a, r in [
                        (0, 8),
                        (-0.23, 24),
                        (-0.15, 38),
                        (0.2, 39),
                        (0.43, 34),
                        (0.35, 25),
                        (0.35, 9),
                    ]
                ],
                BLUE,
                AQUA,
            )
        p.disc(64, 47, 10, RED)
        p.disc(64, 47, 6, GOLD)
    else:
        for col in range(3):
            x = 3 + 41 * col
            p.rect(x, 2, x + 38, 93, NIGHT, BLUE, 2)
            for row in range(10):
                y = 7 + row * 8
                p.rect(x + 4, y, x + 34, y + 5, INDIGO)
                for j in range(5):
                    p.rect(x + 6 + 3 * j, y + 1, x + 6 + 3 * j, y + 4, BLUE)
                p.rect(x + 24, y + 1, x + 26, y + 3, RED if row == 4 else AQUA)
                if (row + col + 2 * i) % 5:
                    p.rect(x + 30, y + 1, x + 32, y + 3, GOLD)
    return p.im


def prop(p, k, t):
    if k == "email":
        p.text("SEP 2025", 6, 12, AQUA, 93)
        p.rect(16, 24, 111, 67, PAPER, GOLD, 2)
        p.line([(18, 65), (64, 36), (109, 65)], GOLD, 2)
        p.poly([(18, 26), (64, 55), (109, 26)], YELLOW, ORANGE, 2)
        for y in (32, 41):
            p.rect(34, y, 91, y + 5, INK)
        for j in range(7):
            x = 16 + 16 * j
            p.disc(
                x,
                82,
                6,
                (MINT if t > 0.16 else CYAN) if j == 0 else INDIGO,
                AQUA if j == 0 else LILAC,
            )
        if t > 0.16:
            p.tick(16, 81, WHITE, 2)
    elif k == "p587":
        p.text("ERDŐS", 12, 14, YELLOW, 92)
        p.text("#587", 34, 45, PAPER, 120)
    elif k == "open":
        p.rect(3, 21, 124, 74, INK, MINT, 3)
        p.text("OPEN", 32, 30, MINT, 108)
        cursor(p, 86 + round(8 * sin(t * tau)), 55 + round(6 * cos(t * tau)))
    elif k == "numbers":
        for y, number, dt, c in [
            (5, "#333", "DEC 25", GOLD),
            (53, "#728", "JAN 04", AQUA),
        ]:
            p.text(dt, y, 10, c, 75)
            p.text(number, y + 14, 24, PAPER, 86)
    elif k == "estimate":
        for j in range(10):
            x, y = 6 + 24 * (j % 5), 4 + 20 * (j // 5)
            active = j < 6
            maybe = (j == 6 or j == 7) and int(t * 6) % 2 == 1
            p.rect(x, y, x + 19, y + 14, MINT if active else GOLD if maybe else INDIGO)
            p.line([(x, y + 1), (x + 10, y + 9), (x + 19, y + 1)], NIGHT, 2)
        p.text("6-8 / 10", 44, 20, YELLOW, 116)
        p.text("ACROSS ALL", 69, 9, AQUA, 100)
        p.text("ATTEMPTS", 82, 10, AQUA, 98)
    elif k == "line":
        if t < 0.18:
            p.text("APRIL", 13, 17, AQUA, 84, 70)
            p.text("16", 39, 46, YELLOW, 78, 70)
        x = 10 + round(104 * step(t, 0.18, 0.54))
        bend = round(17 * (step(t, 0.52, 0.63) - step(t, 0.8, 0.93)))
        rule = [
            (x - round(bend * sqrt(max(0, 1 - ((y - 48) / 18) ** 2))), y)
            for y in range(96)
        ]
        for c, w in [(12, 9), (RED, 5), (11, 1)]:
            p.line(rule, c, w)
    elif k == "ninety":
        p.text("#90", 9, 42, PAPER, 95, 54)
        p.text("$500", 63, 21, YELLOW, 79, 54)
    elif k == "shades":
        shades(p, t)
    elif k == "signs":
        hadamard(p, t)
    elif k == "month":
        date_wheel(p, t)
    elif k == "panic":
        n = min(113, round(113 * step(t, 0.02, 0.72)))
        for j in range(n):
            x, y = 18 + 8 * (j % 12), 2 + 7 * (j // 12)
            c = YELLOW if j > n - 6 else RED
            p.line([(x - 2, y + 5), (x, y), (x + 2, y + 5)], c, 2)
            p.line([(x - 1, y + 3), (x + 1, y + 3)], c)
        p.text(str(n), 74, 20, WHITE, 71)
    elif k == "price36":
        p.text("36.00", 23, 32, YELLOW, 96, 76)
        if t < 0.47:
            p.text("$", 23, 32, MINT, 22, 13)
        else:
            a = 1 - step(t, 0.47, 0.60)
            cursor(p, 4 - round(24 * a), 27 + round(31 * a))
        p.rect(6, 64, 121, 65, MINT)
        p.text("TEN QUESTIONS", 72, 12, PAPER, 120)
    elif k == "friday":
        p.rect(13, 3, 114, 29, RED)
        p.text("NOV", 8, 16, WHITE, 59, 64, None)
        p.text("20", 34, 58, PAPER, 92)
    elif k == "years":
        for j, (year, c) in enumerate(
            [("1985", PAPER), ("2006", YELLOW), ("2008", AQUA)]
        ):
            p.text(year, 5 + j * 31, 23, c, 89)
    else:
        raise ValueError(k)
    return p.im
