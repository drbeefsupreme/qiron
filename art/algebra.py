"""Seven 128 × 96 algebra films. Time is periodic and all geometry is in LED units."""

from functools import lru_cache
from itertools import combinations, product
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

KINDS = ("sofic", "wrong", "groups", "eth", "valiant", "omega", "tensor")
AA = 3
ICE = (174, 246, 255)
BLUE = (33, 121, 255)
CYAN = (3, 223, 255)
JADE = (30, 255, 169)
PINK = (255, 35, 133)
VIOLET = (152, 76, 255)
RED = (255, 63, 38)
GOLD = (255, 182, 28)
WHITE = (255, 249, 220)
BLACK = (0, 0, 0)
X, Y = np.meshgrid(*[(np.arange(n * AA, dtype=np.float32) + 0.5) / AA for n in (128, 96)])


def curve(x):
    x = min(max(x, 0), 1)
    return x * x * (3 - 2 * x)


def gate(x, lo, hi):
    return curve((x - lo) / (hi - lo))


def mix(a, b, f):
    return tuple(round(x + (y - x) * f) for x, y in zip(a, b))


def shade(col, f):
    return mix(BLACK, col, f)


def pixel(x):
    return round(x * AA - 0.5)


def rotate(p, ax=0, ay=0, az=0):
    """Rotate points stored by rows."""
    p = np.asarray(p, dtype=float).copy()
    for i, j, a in ((0, 2, ay), (1, 2, ax), (0, 1, az)):
        p[:, [i, j]] = p[:, [i, j]] @ np.array([[cos(a), sin(a)], [-sin(a), cos(a)]])
    return p


@lru_cache(maxsize=512)
def _glyph(s, w, h, stroke):
    font = ImageFont.truetype(
        str(Path(__file__).resolve().parents[1] / "priv/static/archivo-black.ttf"), 96
    )
    image = Image.new("L", (int(font.getlength(s)) + 30, 160))
    ImageDraw.Draw(image).text((12, 6), s, font=font, fill=255)
    image = image.crop(image.getbbox())
    width = min(w * AA, round(h * AA * image.width / image.height))
    image = image.resize((width, h * AA), Image.Resampling.LANCZOS)
    if stroke:
        n = int(stroke * AA)
        stroke_mask = Image.new("L", (image.width + 2 * n, image.height + 2 * n))
        stroke_mask.paste(image, (n, n))
        return stroke_mask.filter(ImageFilter.MaxFilter(2 * n + 1))
    return image


@lru_cache(maxsize=1024)
def _pearl(radius, color):
    """A small reflective sphere, dark equator, back light and a sharp key."""
    width = 2 * radius + 1
    x, y = np.meshgrid(*[np.linspace(-1, 1, width, dtype=np.float32)] * 2)
    z = np.sqrt((1 - x * x - y * y).clip(0))
    rim = (1 - z) ** 2
    spec = np.exp(-((x + 0.31) ** 2 + (y + 0.42) ** 2) / 0.086)
    light = (z * 0.75 - 0.55 * y - 0.2 * x).clip(0, 1)
    lum = 0.25 + 0.76 * light + 0.48 * np.exp(-(((y - 0.65) / 0.14) ** 2))
    rgb = np.asarray(color) * lum[:, :, None] + (rim * 0.95 + spec * 1.25)[:, :, None] * [
        215,
        234,
        255,
    ]
    alpha = (255 * (1 - x * x - y * y) * radius + 128).clip(0, 255)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), alpha]).astype(np.uint8))


class Board:
    def __init__(self, base=None):
        self.im = Image.new("RGB", X.shape[::-1]) if base is None else Image.fromarray(base)
        self.d = ImageDraw.Draw(self.im)

    def line(self, path, color, width=1):
        self.d.line(
            [(pixel(x), pixel(y)) for x, y in path], color, max(1, round(width * AA)), joint="curve"
        )

    def poly(self, path, color):
        self.d.polygon([(pixel(x), pixel(y)) for x, y in path], color)

    def circle(self, x, y, r, c, w=0):
        box = tuple(map(pixel, (x - r, y - r, x + r, y + r)))
        if w:
            self.d.ellipse(box, outline=c, width=max(1, round(w * AA)))
        else:
            self.d.ellipse(box, c)

    def pearl(self, x, y, r, col, level=1):
        radius = max(1, round(AA * r))
        pearl = _pearl(radius, col)
        if level < 1:
            pearl = Image.blend(Image.new("RGBA", pearl.size, (0, 0, 0, 255)), pearl, level)
            pearl.putalpha(_pearl(radius, col).getchannel("A"))
        self.im.paste(pearl, (pixel(x) - radius, pixel(y) - radius), pearl)

    def spark(self, x, y, r, col=WHITE):
        self.poly(
            [
                (
                    x + cos(i * pi / 4) * r * (0.25 if i % 2 else 1),
                    y + sin(i * pi / 4) * r * (0.25 if i % 2 else 1),
                )
                for i in range(8)
            ],
            col,
        )
        self.circle(x, y, r * 0.26, WHITE)

    def words(self, s, x, y, h, c, w=124, stroke=0):
        for outline in [stroke, 0] if stroke else [0]:
            m = _glyph(str(s), int(w), int(h), outline)
            x0, y0 = round(AA * x - m.width / 2), round(AA * y - m.height / 2)
            self.im.paste((7, 4, 28) if outline else c, (x0, y0, x0 + m.width, y0 + m.height), m)

    def finish(self):
        raw = self.im.resize((128, 96), Image.Resampling.LANCZOS)
        # Bloom is cut off in the darks so the other Qiron layers show through.
        glow = np.asarray(raw.filter(ImageFilter.GaussianBlur(2.4)), dtype=np.float32)
        rgb = np.asarray(raw) + 0.34 * glow
        rgb[rgb.max(axis=2) < 9] = 0
        return Image.fromarray(rgb.clip(0, 255).astype(np.uint8))


def sofic(t):
    """Prefix substitution (0,10,11) -> (10,0,11) in Thompson's V."""
    a = t * tau
    g = ((X - 17) / 94).clip(0, 1)
    warp = g * g * (3 - 2 * g)
    arch = np.sin(pi * g)
    # Tube widths track the weight 2^(-length) of each prefix cylinder.
    im = np.zeros((*X.shape, 3), dtype=np.float32)
    sparks = []
    # Render back-to-front. The sample bits on every rope travel together.
    choices = ((77, 77, VIOLET), (50, 19, PINK), (19, 50, CYAN))
    for j, (start, end, color) in enumerate(choices):
        wave = 7 if j == 0 else 4
        y = start + (end - start) * warp + wave * arch * np.sin(g * tau - a + 2 * j)
        r = 6.3 * (1 + (1 - warp if j == 2 else warp if j == 1 else 0))
        pressure = np.cos(pi * (g - 3 * t - j / 5)) ** 36
        h = (Y - y) / (r * (1 + 0.35 * pressure))
        valid = (abs(h) <= 1) & (X >= 14) & (X <= 114)
        h = h[valid]
        z = np.sqrt((1 - h * h).clip(0))
        phase = 3 * np.arcsin(h) + 0.38 * X[valid] - 5 * a
        disks = np.sin(phase) ** 10
        light = 0.15 + 0.45 * z + 0.17 * disks - 0.38 * h
        stripe = np.exp(-(((h + 0.42) / 0.12) ** 2))
        glint = 0.62 * stripe + 0.60 * (1 - z) ** 2 + disks * z * 0.12
        rgb = light[:, None] * color + glint[:, None] * [207, 236, 255]
        rgb += np.exp(-(((h - 0.68) / 0.20) ** 2))[:, None] * np.roll(color, 1) * 0.74
        rgb += pressure[valid][:, None] * [112, 73, 51]
        im[valid] = rgb
        u = (3 * t + j / 5) % 1
        for k in range(9):
            s = u - k * 0.014
            if s <= 0:
                continue
            p = curve(s)
            cx = 17 + 94 * s
            cy = start + (end - start) * p + wave * sin(pi * s) * sin(s * tau - a + 2 * j)
            if j != 1 or abs(s - 0.5) > 0.25:
                sparks.append((cx, cy, k))
    board = Board(im.clip(0, 255).astype(np.uint8))
    for x, y, k in reversed(sparks):
        board.circle(x, y, 2.9 - 0.26 * k, mix(WHITE, GOLD, k / 8))
        if k == 0:
            board.spark(x, y, 7, GOLD)
    for x, choices in ((14, (CYAN, PINK, VIOLET)), (114, (PINK, CYAN, VIOLET))):
        for s, y, c, r in zip(("0", "10", "11"), (19, 50, 77), choices, (13, 12, 12)):
            board.circle(x, y, r + 1, (5, 3, 23))
            board.circle(x, y, r, c, 1.5)
            board.words(s, x, y, 11 if s == "0" else 9, WHITE, 17)
    return board.finish()


CORNERS = np.array(list(product((-1, 1), repeat=3)), float)


def crystal(buffer, depth, center, axes, size, color, phase):
    """Ray/box intersection with beveled normals and an engraved square on each face."""
    x, y, z = center
    radius = 1.74 * size
    region = np.s_[
        max(0, pixel(y - radius)) : pixel(y + radius) + 1,
        max(0, pixel(x - radius)) : pixel(x + radius) + 1,
    ]
    # A ray is u + t*direction in the local coordinates of this crystal.
    u = np.stack([X[region] - x, Y[region] - y], axis=-1) @ axes[:, :2].T
    direction = axes[:, 2]
    intercept = ((np.copysign(size, direction) - u) / direction).min(axis=-1)
    loc = u + intercept[:, :, None] * direction
    keep = (abs(loc).max(axis=-1) < size + 1e-4) & (z + intercept > depth[region])
    depth[region][keep] = z + intercept[keep]
    loc = loc[keep] / size
    n = np.sign(loc) * np.maximum(0, abs(loc) - 0.75)
    n = (n @ axes) / np.linalg.norm(n, axis=1)[:, None]
    # Reflected light bars sweep along a different axis from the opening seam.
    lit = (n @ [-0.33, -0.49, 0.805]).clip(0)
    rim = (1 - abs(n[:, 2])) ** 2
    edge = np.sort(abs(loc))[:, 1]
    inset = np.exp(-(((edge - 0.59) / 0.07) ** 2))
    gloss = np.exp(-(((n[:, 0] - 0.47 * sin(phase)) / 0.17) ** 2))
    face = 0.12 + 0.48 * lit + 0.28 * rim + 0.19 * gloss
    light = 0.32 * inset + 0.98 * lit**16 + 0.58 * edge**8
    rgb = np.asarray(color) * face[:, None] + light[:, None] * [190, 223, 255]
    rgb += (np.exp(-(edge**2) * 4) * (0.45 + 0.35 * cos(phase)))[:, None] * color
    buffer[region][keep] = rgb


def wrong(t):
    """An index of eight in dimension three, one binary factor too many."""
    a = t * tau
    dy = gate(t, 0.10, 0.22) * (1 - gate(t, 0.88, 0.97))
    dz = gate(t, 0.39, 0.52) * (1 - gate(t, 0.78, 0.88))
    angles = (
        0.34 + 0.58 * dz + 0.10 * sin(2 * a),
        -0.60 + 0.20 * sin(a) - pi * gate(t, 0.56, 0.95),
        0.12 * sin(a),
    )
    axes = rotate(np.eye(3), *angles)
    scale = 10.1 + 2.3 * (1 - dy) - 2.5 * dz
    centers = CORNERS * [1, dy, dz] * (14 + 2.6 * dz) @ axes + [47, 48, 0]
    rgb = np.zeros((*X.shape, 3), np.float32)
    depth = np.full_like(X, -100)
    # Initially duplicate layers coincide, then peel apart along a new axis.
    for j in np.argsort(centers[:, 2]):
        col = CYAN if CORNERS[j, 2] > 0 else PINK
        crystal(rgb, depth, centers[j], axes, scale, mix(GOLD, col, dz), 2 * a)
    board = Board(rgb.clip(0, 255).astype(np.uint8))
    # The count appears only at settled cardinalities.
    if dz > 0.94:
        board.words("8", 108, 48, 34, PINK, 32, 1)
    elif dz < 0.03 and dy > 0.95:
        board.words("4?", 106, 48, 25, GOLD, 38, 1)
    elif dy < 0.03:
        board.words("2", 107, 48, 32, WHITE, 30, 1)
    return board.finish()


def dodeca():
    phi = (1 + sqrt(5)) / 2
    points = list(CORNERS)
    for i in range(3):
        for j, k in product((-1, 1), repeat=2):
            points.append(np.roll([0, j * phi, k / phi], i))
    p = np.asarray(points) / sqrt(3)
    edges = [(i, j) for i, j in combinations(range(20), 2) if np.linalg.norm(p[i] - p[j]) < 0.8]
    faces = set()
    for i, j, k in combinations(range(20), 3):
        normal = np.cross(p[j] - p[i], p[k] - p[i])
        dots = p @ normal
        subset = np.flatnonzero(abs(dots - dots[i]) < 1e-8)
        if len(subset) == 5 and np.isclose(abs(dots[i]), abs(dots).max()):
            faces.add(tuple(subset))
    ordered = []
    for subset in sorted(faces):
        points = p[list(subset)]
        center = points.mean(axis=0)
        u = points[0] - center
        v = np.cross(center, u)
        seq = np.argsort(np.arctan2(points @ v, points @ u))
        ordered.append(np.array(subset)[seq])
    return p, edges, ordered


DODECA, EDGES, FACES = dodeca()
# A low-travel assignment from the pentagonal view to the three orbits.
ORBIT = [7, 17, 14, 2, 10, 9, 13, 0, 3, 18, 5, 1, 6, 11, 8, 4, 16, 15, 19, 12]


def groups(t):
    """The Happy Family unfolds into generations. Six pariahs orbit outside."""
    a = t * tau
    unfold = gate(t, 0.23, 0.42) * (1 - gate(t, 0.67, 0.88))
    wobble = 1 - gate(t, 0.08, 0.24) + gate(t, 0.87, 0.99)
    body = rotate(DODECA, 0.553574 + 0.38 * cos(a) * wobble, 0.62 * sin(a) * wobble, a) * 35
    board = Board()
    centers = []
    orbits = ((5, 10, pi / 5), (7, 21.5, 21 * pi / 40), (8, 32.5, pi / 16))
    for i, (n, r, base) in enumerate(orbits):
        for j in range(n):
            spin = tau * gate(t, 0.4, 0.69) if i == 1 else 0
            theta = tau * j / n + base + a - spin
            centers.append([cos(theta) * r, sin(theta) * r, 0])
        if unfold > 0:
            board.circle(64, 48, r, shade((CYAN, GOLD, VIOLET)[i], 0.7 * unfold), 1.2)
    body = body * (1 - unfold) + np.asarray(centers)[ORBIT] * unfold + [64, 48, 0]
    if unfold < 1:
        if unfold < 0.6:
            for face in FACES:
                p = body[face, :2]
                axis = body[face].mean(axis=0) - [64, 48, 0]
                if axis[2] <= 0:
                    continue
                center = p.mean(axis=0)
                power = 1 - gate(unfold, 0, 0.42)
                light = (axis @ [0.3, -0.6, 0.7]) / 29
                color = mix((11, 6, 42), (23, 112, 196), max(0, light))
                board.poly(p, shade(color, power))
                inner = 0.72 * p + 0.28 * center
                board.poly(inner, shade(color, power * 0.44))
                board.line([*inner, inner[0]], shade(CYAN, power * max(0, light)), 0.8)
        for i, j in EDGES:
            bright = (body[i, 2] + body[j, 2] + 70) / 140
            board.line(
                [body[i, :2], body[j, :2]],
                shade(mix(BLUE, ICE, bright), (1 - unfold) * (0.28 + 0.72 * bright)),
                1.55,
            )
    for j in np.argsort(body[:, 2]):
        x, y, z = body[j]
        col = CYAN if ORBIT[j] < 5 else GOLD if ORBIT[j] < 12 else VIOLET
        board.pearl(x, y, 4.3 + 1.4 * z / 35, col, 0.88 + 0.12 * z / 35)
        if ORBIT[j] == 19:
            board.spark(x - 1, y - 1, (4.5 + 2 * sin(3 * a)), GOLD)
    for i in range(6):
        theta = tau * i / 6 - a
        x, y = 64 + cos(theta) * 57, 48 + sin(theta) * 42.2
        for j in range(12):
            g = theta + j * 0.04
            board.line(
                [(64 + 57 * cos(b), 48 + 42.2 * sin(b)) for b in (g, g + 0.05)],
                shade(PINK, (1 - j / 12) ** 2),
                3.5 - 0.2 * j,
            )
        board.pearl(x, y, 5.0, PINK)
    return board.finish()


# Falsifying assignments of four literal triples on a 4-cube. Bit j is x_j.
FORBIDDEN = ((0, 1), (2, 3), (4, 12), (11, 15))
SAT = (5, 13, 9, 8, 10, 14, 6, 7)


def eth(t):
    """Every clause knocks out two assignments. The eight survivors form a cycle."""
    a = t * tau
    q = gate(t, 0.65, 0.778) * (1 - gate(t, 0.893, 0.99))
    restore = gate(t, 0.925, 0.995)
    pos = np.array([[1 if i >> bit & 1 else -1 for bit in range(4)] for i in range(16)], float)
    # Schlegel-style perspective from four dimensions.
    pos[:, :3] = rotate(pos[:, :3], 0.05 + 0.2 * sin(a), 0.45 + 0.1 * sin(a), 0.32 * cos(a))
    p = pos[:, :3] * (21 / (1.45 - 0.5 * pos[:, 3:]))
    center = 45 + 19 * q
    for j, i in enumerate(SAT):
        angle = tau * j / 8 - a
        p[i] = (1 - q) * p[i] + q * np.array([40 * cos(angle), 40 * sin(angle), 0])
    p += [center, 48, 0]
    board = Board()
    if q > 0:
        # Ripple through the eight surviving assignments at the end of the count.
        for j in range(13):
            r = 39 - 2.72 * j
            phi = -a + 0.21 * j
            point = [
                (center + r * cos(phi + k * pi / 4), 48 + r * sin(phi + k * pi / 4))
                for k in range(9)
            ]
            color = mix(BLUE, JADE, 0.5 + 0.5 * sin(3 * a + j * 0.65))
            board.line(point, shade(color, (1 - j / 16) * q * 0.75), 2)
    available = np.ones(16)
    counter = 16
    for j, pair in enumerate(FORBIDDEN):
        progress = (t - 0.09) / 0.14 - j
        if progress >= 0.75:
            counter -= 2
        k = 1 - gate(progress, 0.6, 0.9)
        for i in pair:
            available[i] = max(k, restore)
    for i in range(16):
        for bit in range(4):
            j = i ^ (1 << bit)
            vis = min(available[i], available[j])
            if j < i or not vis or (i in SAT and j in SAT):
                continue
            edge = [p[i, :2], p[j, :2]]
            board.line(edge, shade(VIOLET, vis * 0.33), 2.8)
            board.line(edge, shade((BLUE, VIOLET, VIOLET, CYAN)[bit], vis * 0.91), 1.15)
    cycle = gate(t, 0.585, 0.70) * (1 - restore)
    for j, i in enumerate(SAT):
        v = SAT[(j + 1) % 8]
        board.line([p[i, :2], p[v, :2]], mix(shade(VIOLET, 0.75), JADE, cycle), 1.3 + cycle * 1.1)
    if cycle > 0:
        s = 16 * (t - 0.58) % 8
        u, v = SAT[int(s)], SAT[(int(s) + 1) % 8]
        t0 = s % 1
        glint = (1 - t0) * p[u] + t0 * p[v]
        board.spark(*glint[:2], 5.5 * cycle, GOLD)
    for i in np.argsort(p[:, 2]):
        x, y, z = p[i]
        if available[i] > 0:
            r = 3.8 + z * 0.03
            board.pearl(
                x, y, (r + 1.3 * cycle) * available[i], mix(CYAN, JADE, cycle), available[i]
            )
    for j, (u, v) in enumerate(FORBIDDEN):
        phase = (t - 0.09) / 0.14 - j
        if 0 < phase < 1:
            flash = gate(phase, 0, 0.14) * (1 - gate(phase, 0.62, 0.92))
            if flash:
                board.line([p[u, :2], p[v, :2]], shade(RED, flash), 3)
            for i in (u, v):
                x, y = p[i, :2]
                if flash > 0:
                    board.pearl(x, y, 5.5 * flash, RED)
                    board.spark(x, y, 8 * flash, GOLD)
                if phase > 0.6:
                    board.circle(
                        x, y, 3 + 24 * (phase - 0.6), shade(GOLD, 1 - gate(phase, 0.72, 1)), 1.8
                    )
    if (restore < 0.02 or restore > 0.98) and q < 0.35:
        board.words(
            16 if restore > 0.98 else counter,
            108,
            48,
            31,
            shade(mix(ICE, JADE, cycle), 1 - gate(q, 0, 0.35)),
            34,
            1.2,
        )
    if q > 0.72:
        board.words(8, center, 48, 33, shade(WHITE, gate(q, 0.72, 1)), 38, 1.4)
    return board.finish()


PERM = ((0, 1, 2), (0, 2, 1), (2, 0, 1), (2, 1, 0), (1, 2, 0), (1, 0, 2))


def valiant(t):
    """Signed and unsigned permutation sums on the 3×3 all-ones matrix."""
    board = Board()
    step = min(6, max(0, (t - 0.02) * 7.5))
    index = min(5, int(step))
    phase = step - index
    flash = gate(phase, 0, 0.28) * (1 - gate(phase, 0.79, 1))
    fade = 1 - gate(t, 0.94, 0.995)
    color = CYAN if index % 2 == 0 else PINK
    hit = gate(phase, 0.41, 0.66) * (1 - gate(phase, 0.85, 1))
    # Permutation matrix lights one entry per row and column.
    active = []
    # Opposite signs travel down separate coloured paths.
    for i in range(3):
        x = 16 + 23 * i
        board.line([(x, 12), (x, 84)], (44, 27, 102), 1.1)
        board.line([(10, x + 9), (68, x + 9)], (44, 27, 102), 1.1)
        active.append((16 + 23 * PERM[index][i], 25 + 23 * i))
    for x, sgn in ((3, 1), (75, -1)):
        board.line([(x + sgn * 6, 13), (x, 13), (x, 83), (x + sgn * 6, 83)], (86, 58, 176), 2)
    if flash:
        board.line(active, shade(color, flash), 2.4)
    if hit > 0:
        tail = active[-1]
        for y, c in ((29, color), (68, GOLD)):
            line = [(tail[0], tail[1] + 9), (tail[0], 83), (81, 83), (86, y), (92, y)]
            board.line(line, shade(c, hit * 0.83), 1.8)
            board.spark(86, y, 4 * hit, c)
    for j in range(3):
        for i in range(3):
            x, y = 16 + 23 * i, 25 + 23 * j
            picked = i == PERM[index][j]
            show = flash if picked else 0
            board.pearl(x, y, 7.8 + 1.5 * show, mix((51, 26, 135), color, show))
            board.words("1", x, y, 8, mix((200, 180, 255), WHITE, show), 8, 0.65)
            if show:
                for k in range(3):
                    phi = tau * (t * 3 + k / 3)
                    arc = [
                        (x + 10.7 * cos(b), y + 10.7 * sin(b))
                        for b in np.linspace(phi, phi + 1.52, 11)
                    ]
                    board.line(arc, shade(mix(color, WHITE, 0.38), show), 1.4)
    count = min(6, index + int(phase >= 0.63))
    for j in range(6):
        x = 12 + 10.5 * j
        if j < count:
            board.circle(x, 6, 2.9, shade(CYAN if j % 2 == 0 else PINK, fade))
            board.circle(x, 90, 2.9, shade(GOLD, fade))
        else:
            board.circle(x, 6, 2.5, (68, 41, 132), 1.1)
            board.circle(x, 90, 2.5, (68, 41, 132), 1.1)
    board.words("DET", 105, 10, 10, ICE, 38)
    board.words(count % 2, 105, 31, 24, shade(CYAN, fade), 27)
    board.words("PER", 105, 56, 10, (255, 219, 121), 38)
    board.words(count, 105, 77, 24, shade(GOLD, fade), 27)
    return board.finish()


def prism(points, t, color):
    """Interference fringes on three moving triangular facets in barycentric coordinates."""
    pts = np.asarray(points, dtype=np.float32)
    (x0, y0), (x1, y1), (x2, y2) = pts
    det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
    if abs(det) < 0.01:
        return Board()
    u = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / det
    v = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / det
    w = 1 - u - v
    d = np.minimum(np.minimum(u, v), w)
    inside = d >= 0
    rgb = np.zeros((*X.shape, 3), dtype=np.float32)
    b = np.stack([u[inside], v[inside], w[inside]], axis=1)
    phase = b @ [3.0, 6.2, -3.0] + t * tau
    facet = np.argmin(b, axis=1)
    base = 0.23 + 0.46 * (b.max(axis=1) - d[inside]) + 0.16 * np.sin(phase) ** 12
    light = 0.24 * np.cos(12 * pi * d[inside] + tau * t) ** 16
    rainbow = np.cos(6 * d[inside][:, None] * pi + np.array([0, 2, 4]) - t * tau) ** 2
    rgb[inside] = (
        np.asarray(color)[facet] * base[:, None] + light[:, None] * [137, 194, 255] + rainbow * 52
    )
    return Board(rgb.clip(0, 255).astype(np.uint8))


def cable(board, start, end, t, color, level=1, width=3):
    """An illuminated double helix with two travellers and a narrow core."""
    if level <= 0.005:
        return
    x, y = start
    dx, dy = np.subtract(end, start)
    u = np.linspace(0, 1, 69)
    nx, ny = -dy / np.hypot(dx, dy), dx / np.hypot(dx, dy)
    board.line([start, end], shade(color, 0.43 * level), width * 2.5)
    board.line([start, end], shade(color, level), width * 0.9)
    warp = np.sin(u * 5 * pi - tau * t) * width
    for sign in (-1, 1):
        path = list(zip(x + u * dx + nx * warp * sign, y + u * dy + ny * warp * sign))
        board.line(path, shade(mix(color, WHITE, 0.46 if sign < 0 else 0.05), level), 1.2)
    for offset in (0, 0.5):
        q = (t + offset) % 1
        for k in reversed(range(12)):
            s = (q - 0.013 * k) % 1
            board.circle(
                x + s * dx,
                y + s * dy,
                width * (0.85 - 0.058 * k),
                shade(mix(WHITE, color, k / 12), level),
            )
        board.spark(x + q * dx, y + q * dy, (width + 2) * level, color)


def omega(t):
    """Three edge bits (i,j,k) choose A_ij, B_jk and C_ki. Visit in Gray order."""
    a = t * tau
    angle = np.arange(3) * tau / 3 + a - pi / 2 - tau / 3
    p = np.stack((64 + 46 * np.cos(angle), 48 + 32 * np.sin(angle)), axis=1)
    cols = (CYAN, PINK, GOLD)
    board = prism(p, t, cols)
    idx = int(8 * t) % 8
    gray = idx ^ (idx >> 1)
    prev = (idx - 1) % 8
    changed = gray ^ (prev ^ (prev >> 1))
    bits = [(gray >> j) & 1 for j in range(3)]
    beat = (1 - 8 * t % 1) ** 2
    for j, c in enumerate(cols):
        live = (changed >> j) & 1
        cable(
            board,
            p[(j - 1) % 3],
            p[j],
            4 * t + j / 3,
            c,
            0.65 + 0.35 * bits[j],
            2.9 + 2.7 * live * beat,
        )
    # The announced exponent is a caption, separate from this 2 × 2 example.
    board.circle(64, 48, 17, (13, 8, 46))
    board.circle(64, 48, 16.5, ICE, 1.3)
    board.words("9", 59, 43, 12, WHITE, 12)
    board.words("4", 69, 53, 12, WHITE, 12)
    board.line([(57, 56), (71, 40)], GOLD, 2)
    for i, (x, y) in enumerate(p):
        c = cols[i]
        board.circle(x, y, 15, (10, 7, 28))
        board.circle(x, y, 14.5, c, 1.8)
        for row, col in product(range(2), repeat=2):
            active = bits[i] == row and bits[(i + 1) % 3] == col
            x1, y1 = x + 5.1 * (2 * col - 1), y + 5.1 * (2 * row - 1)
            if active:
                board.circle(x1, y1, 5.9, c)
                board.pearl(x1, y1, 4.9, WHITE)
            else:
                board.pearl(x1, y1, 3.0, (52, 43, 128))
    return board.finish()


def tensor(t):
    """One bit shared by two, then three points. Trace precisely half the perimeter."""
    a = t * tau
    rise = gate(t, 0.11, 0.43) * (1 - gate(t, 0.77, 0.99))
    # A rigid roll preserves lengths, including during the shared-index lift.
    base = np.array([[-38, 0], [0, -sqrt(3) * 38 * rise], [38, 0]], float)
    base[:, 1] += 0.5 * sqrt(3) * 38 * rise
    roll = 0.47 * sin(a * 2 + 0.4) * (1 - rise) + 0.032 * cos(a * 2)
    p = base @ np.array([[cos(roll), sin(roll)], [-sin(roll), cos(roll)]]) + [64, 48]
    board = prism(p, t, (JADE, BLUE, VIOLET))
    # Split an iridescent wavefront as the third copy rises.
    for sign, side in ((-1, 0), (1, 2)):
        for i, c in enumerate((PINK, GOLD, JADE, CYAN, VIOLET)):
            points = []
            x, y = p[side]
            for j in range(30):
                u = j / 29
                split = rise * (i - 2) * 21 * u
                points.append(
                    (
                        x + sign * 35 * u,
                        y + u * (48 - y) + split + 10 * sin(4 * u - a * 2 + i * 0.45) * u,
                    )
                )
            board.line(points, shade(c, 0.56), 2.3)
    for j in range(3):
        cable(
            board,
            p[j],
            p[(j + 1) % 3],
            t * 3 + j / 3,
            VIOLET if j < 2 else CYAN,
            rise if j < 2 else 1,
            3 if j < 2 else 4.5,
        )
    # From the top vertex down the left side to the midpoint of the base.
    progress = gate(t, 0.43, 0.62) * (1 - gate(t, 0.74, 0.77))
    if progress > 0:
        q = progress * 1.5
        endpoint = p[1] + min(q, 1) * (p[0] - p[1])
        path = [p[1], endpoint]
        if q > 1:
            endpoint = p[0] + (q - 1) * (p[2] - p[0])
            path.append(endpoint)
        board.line(path, (167, 61, 5), 7.3)
        board.line(path, GOLD, 5.6)
        board.line(path, (255, 246, 135), 1.8)
        board.spark(*endpoint, 7)
    bit = int(t * 8) % 2
    for i, (x, y) in enumerate(p):
        if i == 1 and rise < 0.20:
            continue
        r = 11.6 if i != 1 else 11.6 * rise
        c = (JADE, GOLD)[bit]
        board.circle(x, y, r + 1.5, (13, 8, 39))
        board.circle(x, y, r, c, 2.2)
        if r > 6:
            board.words(bit, x, y, int(r + 1), WHITE, 14)
    if rise == 1:
        board.words("3/2", 64, 57, 14, WHITE, 36, 1.4)
    elif rise == 0:
        board.words("1", 64, 29, 16, ICE, 18, 1)
    return board.finish()


def draw(key, t):
    return {
        "sofic": sofic,
        "wrong": wrong,
        "groups": groups,
        "eth": eth,
        "valiant": valiant,
        "omega": omega,
        "tensor": tensor,
    }[key](t)
