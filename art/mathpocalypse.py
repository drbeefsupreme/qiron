"""Draw the Mathpocalypse loops on the panel's native grid. Requires Pillow and NumPy."""

import json
import sys
from functools import lru_cache
from importlib import import_module
from itertools import combinations
from math import cos, radians, sin, tau
from pathlib import Path
from random import Random

import numpy as np
import shoot
import skein
from PIL import GifImagePlugin, Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / "priv/static"
OUT = ROOT / "math"
BANK = json.loads((OUT / "catalog.json").read_text())
# Transparent, opaque black, midnight through violet, then the hot and cold ramps.
COLORS = """
000000 010104 100b28 221451 422492 7344ff af78ff e8ccff
661558 bf197a ff3293 ff87c0 821d39 f4393a ff7026 ffaa3d
ffdf55 fff7bb ffffff 154989 1478fb 00caf7 65ffff cffffc
12423c 06ac83 48ffae c5ff4f 623625 c67446 ffbc87 ffe3cd
"""
(
    Z,
    K,
    N,
    D,
    V,
    P,
    L,
    ICE,
    PLUM,
    RUBY,
    PINK,
    ROSE,
    BLOOD,
    RED,
    ORANGE,
    GOLD,
    YELLOW,
    CREAM,
    W,
    SEA,
    BLUE,
    CYAN,
    AQUA,
    FOAM,
    PINE,
    TEAL,
    GREEN,
    LIME,
    EARTH,
    RUST,
    PEACH,
    MILK,
) = range(32)
RAYS = (PINK, GOLD, YELLOW, GREEN, AQUA, BLUE, L, PINK)
PALETTE = bytes.fromhex(COLORS)
# Twelve ramps for the glazed strand. A frame still fits in a 128-colour table.
GLAZE = bytes.fromhex("""
25165d 3a208b 532bce 704fee 926bff b694ff e2baff fcefff
271068 5704a6 8c21d4 b544fc e46fff f4a3ff ffd5fd fff4ff
3b0b56 761074 b716a0 e826bd ff47ce ff89df ffbcea fff2fb
400d44 7a0e61 bb0c75 f7218e ff509e ff7ebe ffb6d3 fff5fc
590e38 951332 cc143d f63453 ff666d ff8d90 ffbfb7 fff4df
55172c 9a2620 bc3216 f45315 ff7d30 ffab5a ffd595 fff6d2
5d2134 9d381c d75c0e f78b12 ffb922 ffdd58 fff2a9 fffff1
512565 9a3d6f dd606b ff9578 ffa88f ffc7bb ffe3d2 fff8f6
30286c 5946aa 8a73de a79dfd c0c1ff e4d5ff f6ebff ffffff
0f2555 004e88 0879b6 009ee0 05d9ff 70f9ff b2ffff efffff
09195b 143a94 135ad2 1278f7 289fff 68c6ff 9de7ff dcfdff
1b1354 291e8b 3236b7 4b50f8 697bff 9f99ff c0cdff f2eeff
""")
FONT = ImageFont.truetype(str(ROOT / "archivo-black.ttf"), 64)
X, Y = np.meshgrid(np.arange(128) - 63.5, np.arange(96) - 47.5)


def canvas(fill=Z):
    layer = Image.new("P", (128, 96), fill)
    layer.putpalette(PALETTE)
    return layer


@lru_cache(None)
def letters(word, width, height):
    box = FONT.getbbox(word)
    mask = Image.new("L", (box[2] - box[0], box[3] - box[1]))
    ImageDraw.Draw(mask).text((-box[0], -box[1]), word, font=FONT, fill=255)
    mask = mask.crop(mask.getbbox())
    width = min(width, round(height * mask.width / mask.height * 1.15))
    mask = mask.resize((width, height), Image.Resampling.LANCZOS)
    return mask.point(lambda v: 255 if v > 104 else 0, "1")


class Panel:
    def __init__(self):
        self.im = canvas()
        self.d = ImageDraw.Draw(self.im)

    def rect(self, a, b, x, y, c, edge=None, w=1):
        self.d.rectangle((a, b, x, y), c, edge, w)

    def disc(self, x, y, r, c, edge=None, w=1, ry=None):
        s = r if ry is None else ry
        self.d.ellipse((x - r, y - s, x + r, y + s), c, edge, w)

    def line(self, points, c, w=1):
        self.d.line(points, c, w, joint="curve")

    def poly(self, points, c, edge=None, w=1):
        self.d.polygon(points, c, edge, w)

    def text(self, word, y, h, c=W, width=119, x=64, shadow=N):
        mask = letters(str(word), width, h)
        a, b = round(x - mask.width / 2), round(y)
        if shadow is not None:
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (0, 2)):
                self.im.paste(shadow, (a + dx, b + dy), mask)
        self.im.paste(c, (a, b), mask)

    def spark(self, x, y, r, c):
        x, y, r = round(x), round(y), round(r)
        self.line([(x - r, y), (x + r, y)], c)
        self.line([(x, y - r), (x, y + r)], c)
        if r > 2:
            self.disc(x, y, 1, W)

    def node(self, x, y, c, r=4):
        self.disc(x, y, r + 1, N)
        self.disc(x, y, r, c)
        self.disc(x - 1, y - 1, 1, W)

    def tick(self, x, y, c=GREEN, w=4):
        self.line([(x - 8, y), (x - 2, y + 6), (x + 9, y - 7)], N, w + 3)
        self.line([(x - 8, y), (x - 2, y + 6), (x + 9, y - 7)], c, w)

    def arrow(self, x, y, c, sign=1):
        self.poly([(x + 5 * sign, y), (x - 4 * sign, y - 6), (x - 4 * sign, y + 6)], c)


def ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def path(n, point):
    return [point(tau * i / n) for i in range(n + 1)]


def space(p, t, kind):
    if kind == "grid":
        for x in range(0, 129, 16):
            p.line([(x, 0), (x, 96)], D)
        for y in range(0, 112, 16):
            p.line([(0, y - 16 * t), (127, y - 16 * t)], D)
            for x in range(0, 129, 16):
                p.spark(x, y - 16 * t, 1, V)
    elif kind == "cosmos":
        rng = Random(128)
        for i in range(135):
            b = rng.random() * tau
            u = (rng.random() + t) % 1
            r = 9 + 76 * u * u
            x, y = 64 + r * cos(b), 48 + r * sin(b)
            c = (D, V, P, BLUE, L, PINK, CYAN, ICE)[i % 8]
            if i % 11 == 0:
                p.spark(x, y, 1 + 2 * u, c)
            else:
                p.line([(x, y), (x + 5 * u**3 * cos(b), y + 5 * u**3 * sin(b))], c)
    elif kind == "rain":
        for x in range(0, 128, 7):
            rng = Random(x)
            for j in range(14):
                y = (8 * j + 112 * (1 + x % 3) * t + x * x) % 112 - 8
                c = (PINE, TEAL, GREEN)[(j == 11) + (j >= 11)]
                p.rect(x, y, x + 3, y + 5, None, c) if rng.randint(0, 1) else p.rect(
                    x + 2, y, x + 2, y + 5, c
                )
    elif kind == "burst":
        for j in range(20):
            b = tau * (j + t) / 20
            p.poly(
                [
                    (64, 48),
                    (64 + 90 * cos(b), 48 + 90 * sin(b)),
                    (64 + 90 * cos(b + 0.13), 48 + 90 * sin(b + 0.13)),
                ],
                PLUM,
            )
    elif kind == "halo":
        for r, c in [(46, GOLD), (43, YELLOW), (40, RUST)]:
            p.disc(64, 47, r, None, c)
        for j in range(24):
            b = tau * (j + t) / 24
            p.spark(64 + 43 * cos(b), 47 + 43 * sin(b), 2, CREAM)
    elif kind == "frame":
        for x, s in [(3, 1), (124, -1)]:
            for y, m in [(3, 1), (92, -1)]:
                p.line([(x, y + m * 9), (x, y), (x + s * 9, y)], CREAM, 2)
        p.disc(16, 13, 3, RED if t < 0.65 else BLOOD)
        p.text("REC", 10, 7, W, 18, 31)


def trefoil(p, t):
    # A tubular neighbourhood of a (2,3) torus knot, with a z buffer.
    # The moving specular band follows the strand through the crossings.
    s = np.linspace(0, tau, 540, endpoint=False)
    a = tau * t
    r = 30 + 13 * np.cos(3 * s)
    b = 2 * s + 0.15 * sin(a)
    x, y, z = r * np.sin(b) * 1.2, -r * np.cos(b), 17 * np.sin(3 * s)
    u = 0.17 * cos(a)
    y, z = y * cos(u) - z * sin(u) + 3, y * sin(u) + z * cos(u)
    depth = np.full((96, 128), -1e3)
    screen = np.zeros((96, 128), dtype=np.uint8)
    p.im.putpalette(PALETTE + GLAZE)
    for i, (cx, cy, cz) in enumerate(zip(x + 63.5, y + 47.5, z)):
        j, k = round(cx), round(cy)
        sy, sx = slice(max(0, k - 8), k + 9), slice(max(0, j - 8), j + 9)
        dx = X[sy, sx] + 63.5 - cx
        dy = Y[sy, sx] + 47.5 - cy
        d = dx * dx + dy * dy
        nz = np.sqrt(np.maximum(0, 6.9**2 - d))
        front = np.where(d > 6.9**2, cz - 6, cz + nz)
        hit = (d < 8**2) & (front > depth[sy, sx])
        light = (0.74 * nz - 0.29 * dx - 0.58 * dy) / 6.9
        h = (s[i] * 3 / tau - t) % 1
        glow = 0.55 * max(0, 1 - abs(h - 0.48) * 7)
        level = np.clip((light * 6 + 0.5 + glow + 0.35 * sin(8 * s[i] - a)).astype(int), 0, 7)
        ink = 32 + 8 * int(((s[i] / tau * 2 - t) % 1) * 12) + level
        screen[sy, sx][hit] = np.where(d > 6.9**2, N, ink)[hit]
        depth[sy, sx][hit] = front[hit]
    p.im.frombytes(screen.tobytes())


def eye(p, t):
    width = 16
    h = round(10 * (1 - ease((t - 0.68) * 24) + ease((t - 0.74) * 20)))
    x = 64 + round(3 * sin(tau * t))
    for j in range(-width - 2, width + 3):
        half = round(h * (1 - (j / width) ** 2))
        p.line([(64 + j, 47 - half - 2), (64 + j, 47 + half + 2)], N, 2)
        if half > 0:
            p.line([(64 + j, 47 - half), (64 + j, 47 + half)], CREAM)
    if h > 2:
        p.disc(x, 47, 8, ORANGE, N, 2, min(8, h))
        p.disc(x, 47, 5, YELLOW, None, 1, min(5, h))
        p.disc(x, 47, 3, N, None, 1, min(3, h))
        p.disc(x - 2, 44, 1, W)
    else:
        p.line([(49, 47), (79, 47)], YELLOW, 2)


def rhombus(p, t):
    # A plateau at each endpoint keeps the count unambiguous on a coarse lattice.
    u = ease((t - 0.18) * 4) - ease((t - 0.77) * 5)
    angle = radians(90 - 30 * u)
    dx, dy = 54 * cos(angle), 54 * sin(angle)
    pts = [
        (49 + sx * 27 + sy * dx * 0.5, 47 - sy * dy * 0.5)
        for sx, sy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    p.poly(pts, D, CYAN, 3)
    if u == 1:
        p.line([pts[1], pts[3]], YELLOW, 3)
    for x, y in pts:
        p.node(x, y, GOLD if u == 1 else AQUA)
    p.text(5 if u == 1 else 4, 26, 32, YELLOW if u == 1 else AQUA, 26, 111)
    p.text("PAIRS", 62, 7, W, 29, 111)
    if u in (0, 1):
        p.text("60°" if u else "90°", 81, 11, ICE, 38, 49)


def cover(p, t):
    verts = [(49, 7), (5, 85), (93, 85), (49, 57)]
    n = min(4, int(t * 5) + 1)
    for i, j in combinations(range(4), 2):
        count = sum(k not in (i, j) for k in range(n))
        a, b = verts[i], verts[j]
        p.line([a, b], (V, PINK, AQUA)[count], 3)
        if count == 2:
            p.line([a, b], N)
        if n < 4 and n - 1 not in (i, j):
            u = (t * 5) % 1
            p.disc(a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]), 2, W)
    for v in verts:
        p.node(*v, GOLD)
    for j in range(4):
        y = 13 + 22 * j
        p.poly(
            [(104, y + 6), (118, y + 6), (111, y - 6)], GREEN if j < n else D, AQUA if j < n else P
        )


def diagram(p, t, kind):
    a = t * tau
    if kind == "ramsey":
        vertices = path(6, lambda b: (64 + 49 * cos(b + a / 6), 48 + 44 * sin(b + a / 6)))[:-1]
        for i, j in combinations(range(6), 2):
            p.line([vertices[i], vertices[j]], PINK if (i - j) % 2 == 0 else BLUE, 2)
        highlight = [vertices[i] for i in [0, 2, 4, 0]]
        p.line(highlight, PINK, 4)
        p.line(highlight, W)
        for v in vertices:
            p.node(*v, CREAM)
    elif kind == "needle":
        for i in reversed(range(30)):
            b = (t - i / 60) * tau
            x, y = 64 + 16 * cos(3 * b), 48 + 12 * sin(3 * b)
            p.line(
                [(x - 34 * cos(b), y - 34 * sin(b)), (x + 34 * cos(b), y + 34 * sin(b))],
                (W, YELLOW, ORANGE, PINK, P, V, D)[min(6, (i + 4) // 5)],
                3 if i == 0 else 1,
            )
    elif kind == "force":
        p.text("FORCED", 38, 18, YELLOW, 112)


def book(p, x, y, c):
    p.rect(x, y, x + 10, y + 33, c, N)
    p.rect(x + 2, y + 2, x + 3, y + 30, ICE)
    p.rect(x + 3, y + 5, x + 8, y + 7, N)
    p.rect(x + 3, y + 23, x + 8, y + 27, N)


def page(p, x, y, c):
    p.poly([(x, y), (x + 12, y), (x + 18, y + 6), (x + 18, y + 23), (x, y + 23)], c, N)
    p.poly([(x + 12, y), (x + 12, y + 6), (x + 18, y + 6)], L)
    for dy in [9, 12, 15, 18]:
        p.rect(x + 3, y + dy, x + 13, y + dy, V)


def exam(p, t, kind):
    score = {"seven": 7, "nine": 9, "sealed": 0}[kind]
    for j in range(10):
        x, y = 6 + (j % 5) * 24, 11 + (j // 5) * 22
        if score:
            p.rect(x, y, x + 19, y + 17, N, L, 2)
            if j < score and j < (t * 2 + 0.25) * 10:
                p.tick(x + 10, y + 7)
        else:
            p.rect(x, y, x + 19, y + 15, CREAM, GOLD)
            p.line([(x, y), (x + 10, y + 9), (x + 19, y)], RUST, 2)
            p.disc(x + 10, y + 8, 3, PINK if int(t * 10) == j else RED)
    p.text(str(score or "?") + "/10", 60, 27, YELLOW if score else ROSE, 97)


def paper(p, t, kind):
    a = t * tau
    if kind == "library":
        for i in range(8):
            book(p, 10 + i * 14, 26 + int(6 * sin(i + a)), RAYS[i])
        p.rect(4, 67, 124, 70, GOLD)
        p.text("8 OF 13", 75, 15, W, 76)
        p.text("FOUND", 4, 13, GREEN, 69)
    elif kind == "flood":
        rng = Random(722)
        for i in range(29):
            x, y = rng.randrange(-8, 122), round((rng.random() + t * (i % 2 + 1)) % 1 * 123) - 23
            page(p, x, y, ICE if i % 2 else AQUA)
        p.rect(12, 21, 116, 74, N)
        p.text("722", 26, 28, YELLOW)
        p.text("PAPERS", 59, 11, W)
    elif kind == "anonymous":
        y = 17 + round(3 * sin(a))
        p.rect(23, y, 105, y + 48, CREAM, ORANGE, 3)
        p.line([(24, y), (64, y + 30), (104, y)], EARTH, 3)
        p.disc(64, y + 25, 15, PINK, BLOOD, 2)
        p.text("?", y + 16, 17, W, 13)
        p.text("4.5M LINES", 76, 13, YELLOW)
    elif kind in ("comments", "readable"):
        count = "17,374,215" if kind == "comments" else "477,124"
        p.rect(3, 10, 124, 86, N, L, 2)
        p.text("LINES" if kind == "comments" else "READABLE", 17, 13, ICE)
        p.text(count, 37, 17, CREAM, 111)
        if kind == "comments":
            p.text("0 COMMENTS" if t > 0.26 else "COMMENTS?", 66, 12, PINK, 108)
        else:
            for j in range(9):
                p.rect(13 + 12 * j, 63, 21 + 12 * j, 77, GREEN if j <= int(t * 12) else V)
    elif kind in ("days", "hours"):
        p.text("FERMAT", 5, 13, CREAM)
        p.disc(64, 52, 29, N, AQUA, 3)
        for j in range(12):
            p.disc(64 + 22 * sin(tau * j / 12), 52 - 22 * cos(tau * j / 12), 1, P)
        p.line([(64, 52), (64 + 18 * sin(a), 52 - 18 * cos(a))], PINK, 3)
        p.line([(64, 52), (64 + 12 * sin(2 * a), 52 - 12 * cos(2 * a))], YELLOW, 3)
        p.text("11 DAYS" if kind == "days" else "30 HOURS", 76, 15, W)
    elif kind == "accepted":
        for i in range(41):
            x, y = 11 + 13 * (i % 9) + (26 if i >= 36 else 0), 8 + 11 * (i // 9)
            p.rect(x, y, x + 7, y + 7, GREEN if i < min(41, round(t * 82)) else V)
        p.text("41/41", 66, 21, YELLOW)


def monster(p, t):
    y = round(3 * sin(tau * t)) + 3
    for sign in [-1, 1]:
        x = 64 + 28 * sign
        p.poly([(x, y + 20), (x + 13 * sign, y + 2), (x + 14 * sign, y + 29)], GOLD)
        p.rect(x - 14, y + 24, x + 14, y + 46, TEAL)
        p.rect(x - 19, y + 47, x + 17, y + 52, GREEN)
    p.rect(29, y + 15, 99, y + 48, GREEN)
    p.rect(41, y + 9, 87, y + 54, GREEN)
    for x in (47, 81):
        p.disc(x, y + 24, 10, CREAM, PINE, 2)
        p.disc(x + 3 * sin(tau * t), y + 24, 5, N)
    p.rect(43, y + 38, 85, y + 50, N)
    for x in range(44, 86, 9):
        p.poly([(x, y + 38), (x + 7, y + 38), (x + 4, y + 44)], W)
    p.text("MONSTER", 64, 12, AQUA)
    p.text("IS SIMPLE", 79, 14, YELLOW)


def silicon(p, t):
    for i in range(9):
        x = 32 + 8 * i
        for y in [4, 80]:
            p.rect(x, y, x + 3, y + 11, GOLD if i <= int(9 * t) else L)
        for j in [12, 102]:
            p.rect(j, x - 17, j + 13, x - 14, L)
    p.rect(25, 14, 102, 81, V, ICE, 3)
    p.rect(31, 21, 96, 75, N, P, 2)
    p.disc(64, 48, 22, PLUM)
    p.disc(64, 48, 20, RED)
    p.disc(64, 48, 13, ORANGE)
    p.disc(64, 48, round(7 + 2 * sin(tau * t)), YELLOW)
    p.disc(59, 42, 3, W)


def weights(p, y, x=64, span=51):
    p.rect(x - span, y - 2, x + span, y + 2, ICE)
    for sign in (-1, 1):
        for j, r in enumerate([17, 14, 9]):
            u = x + sign * (span - 18 + 6 * j)
            p.rect(u - 3, y - r, u + 3, y + r, (PINK, ORANGE, YELLOW)[j], N)
            p.rect(u - 1, y - r + 2, u, y - r + 5, CREAM)


def rep(p, t, kind):
    u = ease(t * 3) - ease((t - 0.63) * 3)
    if kind == "weight":
        y = 72 - round(48 * u)
        p.line([(0, 93), (127, 93)], V, 2)
        weights(p, y)
        for i in [0, 1]:
            x = 43 + 42 * i
            p.rect(x - 5, 0, x + 5, y - 4, PEACH)
            p.rect(x - 6, y - 15, x + 6, y - 10, RED)
            p.rect(x - 7, y - 7, x + 7, y + 5, PEACH, EARTH)
            for j in range(3):
                p.line([(x - 4 + 4 * j, y - 4), (x - 4 + 4 * j, y + 2)], RUST)
        return
    # A tiny warehouse truck actually hoists the plates.
    y = 72 - round(44 * u)
    p.line([(1, 87), (126, 87)], V, 2)
    p.rect(6, 47, 59, 74, GOLD, EARTH, 2)
    p.rect(17, 21, 48, 51, N, YELLOW, 4)
    p.rect(20, 23, 44, 43, SEA)
    p.line([(22, 41), (36, 24)], CYAN, 3)
    p.rect(12, 15, 51, 20, ORANGE)
    p.rect(22, 10, 30, 14, YELLOW)
    p.rect(8, 58, 56, 63, EARTH)
    p.rect(56, 11, 62, 76, L)
    p.rect(59, 11, 61, 76, V)
    p.rect(56, y + 6, 120, y + 10, ICE)
    for x in (19, 49):
        p.disc(x, 76, 11, N, L, 2)
        p.disc(x, 76, 5, GOLD)
        p.disc(x, 76, 2, EARTH)
    p.rect(72, y - 15, 111, y + 5, N)
    for x in (74, 81, 99, 106):
        p.rect(x, y - 13, x + 5, y + 5, PINK)
        p.rect(x + 1, y - 12, x + 2, y - 8, ROSE)
    p.rect(68, y - 5, 118, y - 2, ICE)
    if u == 1:
        p.spark(108, 10, 4, YELLOW)


def gag(p, t, kind):
    a = t * tau
    if kind == "title":
        for j, (word, c) in enumerate([("MATH", CREAM), ("POCA", ORANGE), ("LYPSE", PINK)]):
            p.text(word, 6 + 29 * j, 24, c, 115, 64 + 3 * sin(a + 2 * j), V)
    elif kind == "review":
        p.rect(18, 8, 110, 87, CREAM, GOLD, 2)
        p.text("REVIEWER", 14, 11, N, 83, 64, None)
        p.text("2", 29, 31, N, 32, 64, None)
        if t > 0.26:
            p.rect(6, 55, 123, 84, RED, BLOOD, 2)
            p.text("REJECT", 60, 16, W)
    elif kind == "we":
        p.text("WE", 14, 31, CREAM)
        p.text("SHOW", 51, 24, CREAM)
        if t < 0.76:
            p.rect(27, 80, 100, 84, PINK)
    elif kind == "amen":
        p.disc(64, 24, 24, None, GOLD, 3, 9)
        p.text("Q.E.D.", 39, 28, CREAM)
        p.spark(64 + 24 * cos(a), 24 + 9 * sin(a), 4, W)
    elif kind == "black":
        p.rect(0, 0, 127, 95, K)
    else:
        raise ValueError(kind)


def draw(kind, t):
    if kind in skein.KINDS:
        return skein.draw(kind, t, PALETTE)
    p = Panel()
    if kind in ("cosmos", "grid", "rain", "halo", "frame", "burst"):
        space(p, t, kind)
    elif kind == "knot":
        trefoil(p, t)
    elif kind == "eye":
        eye(p, t)
    elif kind == "rhombus":
        rhombus(p, t)
    elif kind == "cycles":
        cover(p, t)
    elif kind in ("ramsey", "needle", "force"):
        diagram(p, t, kind)
    elif kind in ("seven", "nine", "sealed"):
        exam(p, t, kind)
    elif kind in (
        "library",
        "flood",
        "anonymous",
        "days",
        "hours",
        "accepted",
        "readable",
        "comments",
    ):
        paper(p, t, kind)
    elif kind == "monster":
        monster(p, t)
    elif kind == "silicon":
        silicon(p, t)
    elif kind in ("weight", "forklift"):
        rep(p, t, kind)
    else:
        gag(p, t, kind)
    return p.im


def write(path, frames, duration, transparent, *, keep_frames=False):
    with path.open("wb") as stream:
        header, _ = GifImagePlugin.getheader(frames[0], info={"loop": 0, "background": 0})
        stream.writelines(header)
        options = {"disposal": 2, "transparency": 0} if transparent else {"disposal": 1}
        start = 0
        for i, frame in enumerate(frames):
            if (
                not keep_frames
                and i + 1 < len(frames)
                and frame.tobytes() == frames[i + 1].tobytes()
            ):
                continue
            stream.writelines(
                GifImagePlugin.getdata(frame, duration=(i - start + 1) * duration, **options)
            )
            start = i + 1
        stream.write(b";")


def timing(key):
    if key in skein.KINDS:
        return skein.FRAMES, 40
    longer = {
        "knot",
        "eye",
        "rhombus",
        "cosmos",
        "monster",
        "title",
        "amen",
        "sealed",
        "grid",
        "seven",
        "nine",
    }
    return (80, 80) if key in longer else (50, 100)


def motion_frames(item):
    """Train one palette on the whole loop. Preserve true black as the layer cutout."""
    key = item["key"]
    renderer = import_module(item["renderer"])
    if key not in renderer.KINDS:
        raise ValueError(f"{key} missing from {renderer.__name__}")
    frame_count = 160
    stills = []
    samples = []
    for i in range(frame_count):
        image = renderer.draw(key, i / frame_count)
        if image.size != (128, 96) or image.mode not in ("RGB", "RGBA"):
            raise ValueError(f"Invalid {key} frame {i}")
        if image.mode == "RGBA":
            background = Image.new("RGB", image.size)
            background.paste(image, mask=image.getchannel("A"))
            image = background
        stills.append(image)
        pixels = np.asarray(image).reshape(-1, 3)
        samples.append(pixels[pixels.max(axis=1) > 8][::4])
    colours = np.concatenate(samples)
    table = Image.fromarray(colours.reshape(-1, 1, 3)).quantize(254)
    palette = Image.new("P", (1, 1))
    palette.putpalette(bytes.fromhex("000000 090617") + bytes(table.getpalette()))
    return [im.quantize(palette=palette, dither=Image.Dither.NONE) for im in stills]


def build(only):
    posters = OUT / "posters"
    posters.mkdir(exist_ok=True)
    for item in BANK:
        key = item["key"]
        if item["group"] == "Portraits" or only and key not in only:
            continue
        if key == "faces":
            # By year of birth. Duration drops from 960 ms to 120 ms per portrait.
            order = """fermat newton euler germain gauss dirichlet lovelace riemann
                       cantor poincare hilbert einstein noether ramanujan turing erdos
                       grothendieck wiles faltings mirzakhani""".split()
            shots = [(OUT / (k + ".gif"), round(3 + 21 * 0.8**i)) for i, k in enumerate(order)]
            frames = [shoot.faces(Panel(), shots, i) for i in range(sum(n for _, n in shots) + 27)]
            delay = 40
        elif item["group"] == "Shoot":
            frames = [shoot.prop(Panel(), key, i / 160) for i in range(160)]
            delay = 40
        elif "renderer" in item:
            frames, delay = motion_frames(item), 40
        else:
            n, delay = timing(key)
            frames = [draw(key, i / n) for i in range(n)]
        n = len(frames)
        write(OUT / (key + ".gif"), frames, delay, True, keep_frames="renderer" in item)
        still = frames[item.get("poster", round((0.4 if key == "lasagna" else 0.6) * n))]
        still.save(posters / (key + ".png"), transparency=0)


if __name__ == "__main__":
    build(sys.argv[1:])
