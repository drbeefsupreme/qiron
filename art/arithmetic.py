"""Arithmetic cutaways. Times are fractions of one 160-frame revolution."""

from functools import lru_cache
from itertools import pairwise
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

KINDS = ("factorial", "primitive", "mordell", "effective", "abc", "sum")
AA = 3
SHAPE = 128 * AA, 96 * AA
FONT = Path(__file__).resolve().parents[1] / "priv/static/archivo-black.ttf"

BLACK = (0, 0, 0)
WHITE = (255, 255, 239)
GOLD = (255, 159, 18)
LEMON = (255, 226, 73)
CYAN = (17, 229, 255)
JADE = (29, 255, 150)
RED = (255, 32, 81)
INDIGO = (86, 62, 255)
VIOLET = (213, 56, 255)


def ease(a):
    u = min(1.0, max(0.0, a))
    return u * u * (3 - 2 * u)


def between(a, b, t):
    return a + (b - a) * t


def mix(a, b, t):
    return tuple(round(between(u, v, t)) for u, v in zip(a, b))


def dim(color, t):
    return mix(BLACK, color, t)


def xy(x, y):
    return round(AA * x), round(AA * y)


def line(im, points, color, width=1):
    ImageDraw.Draw(im).line([xy(*p) for p in points], color, round(width * AA), joint="curve")


def ring(im, x, y, r, color, width=1):
    box = xy(x - r, y - r) + xy(x + r, y + r)
    ImageDraw.Draw(im).ellipse(box, outline=color, width=round(width * AA))


@lru_cache(96)
def lettering(word, height):
    font = ImageFont.truetype(str(FONT), height * 2)
    x1, y1, x2, y2 = font.getbbox(word)
    mask = Image.new("L", (x2 - x1, y2 - y1))
    ImageDraw.Draw(mask).text((-x1, -y1), word, 255, font)
    mask = mask.crop(mask.getbbox())
    return mask.resize((round(mask.width * height / mask.height), height), Image.Resampling.LANCZOS)


def label(im, x, y, word, h, color=WHITE):
    if h < 1.5:
        return
    m = lettering(str(word), round(h * AA))
    left = round(x * AA - m.width / 2)
    top = round(y * AA - m.height / 2)
    im.paste(color, (left, top, left + m.width, top + m.height), m)


def flare(im, x, y, r, tint):
    """A four-point flare with soft falloff, added in linear channel values."""
    if r < 1:
        return
    left, top = xy(x - r, y - r)
    x0, y0 = xy(x, y)
    right, bottom = xy(x + r, y + r)
    if right <= 0 or bottom <= 0 or left >= im.width or top >= im.height:
        return
    dy, dx = np.ogrid[top - y0 : bottom - y0, left - x0 : right - x0]
    u, v = (dx / (r * AA)) ** 2, (dy / (r * AA)) ** 2
    radial = u + v
    cross = np.exp(-150 * u - 4 * v) + np.exp(-150 * v - 4 * u)
    fill = (0.72 * np.exp(-5 * radial) + cross)[:, :, None] * tint
    fill += (420 * np.exp(-18 * radial))[:, :, None]
    rgb = np.array(im.crop((left, top, right, bottom))) + fill
    im.paste(Image.fromarray(np.minimum(rgb, 255).astype("uint8")), (left, top))


@lru_cache(512)
def cabochon(radius, color):
    u = np.arange(-radius, radius + 1, dtype=np.float32) / radius
    x, y = u[None, :], u[:, None]
    d = x * x + y * y
    z = np.sqrt(np.clip(1 - d, 0, 1))
    rim = np.exp(-(((z - 0.4) / 0.15) ** 2))
    soft = 0.12 + 0.82 * rim + 0.52 * np.exp(-8 * (y - 0.66) ** 2)
    light = np.clip(0.71 * z - 0.7 * y, 0, 1)
    rgb = (soft + 0.27 * light**4)[:, :, None] * color
    spec = np.maximum(0, 0.52 * z - 0.74 * y - 0.43 * x) ** 40
    rgb += (spec * 230 + 54 * np.exp(-4 * z))[:, :, None]
    alpha = (d <= 1)[:, :, None] * 255
    return Image.fromarray(np.dstack((rgb.clip(0, 255), alpha)).astype("uint8"))


def orb(im, x, y, r, color, digit=None):
    if r < 0.5:
        return
    radius = round(r * AA)
    tile = cabochon(radius, color)
    u, v = xy(x, y)
    im.paste(tile, (u - radius, v - radius), tile)
    if digit is not None:
        label(im, x, y + 0.2, digit, r * (0.76 if int(digit) > 9 else 1.07))


def finish(im, glow=0.36):
    panel = im.resize((128, 96), Image.Resampling.LANCZOS)
    rgb = np.asarray(panel)
    hot = Image.fromarray(np.maximum(0, rgb.astype(np.int16) - 105).astype("uint8"))
    light = np.asarray(hot.filter(ImageFilter.GaussianBlur(1.8)))
    return Image.fromarray(np.minimum(rgb + glow * light, 255).astype("uint8"))


def factorial(t):
    """Kummer's theorem. Each of the four 1 + 1 collisions sends one gold carry left."""
    x0 = 112
    y0 = 51
    a = tau * t
    rewind = ease((t - 0.885) / 0.11)
    incoming = ease((t - 0.89) / 0.108)
    # Each glass tube is a place value. A lacquered rim reflects the traveling collision.
    u = (np.arange(SHAPE[0]) / AA - 4) % 24 - 12
    v = np.arange(SHAPE[1])[:, None] / AA - 48
    side = np.clip(1 - (u / 11.2) ** 2, 0, 1) ** 0.5
    tick = 34 + 3.5 * side
    inside = (abs(v) < tick) & (abs(u) < 11.2)
    flash = np.exp(-(((abs(v) - tick) / 1.6) ** 2))
    reflection = 0.33 * np.exp(-(((u + 9) / 0.7) ** 2)) * (0.4 + 0.6 * np.cos(v / 21 + a) ** 2)
    reflection += 0.093 * np.exp(-(((u - 7) / 1.8) ** 2)) + 0.028 + 0.05 * (1 - side) ** 2
    reflection += 0.35 * np.exp(-(((v - 34 - 3.5 * side) / 2.4) ** 2))
    glass = (reflection * inside + 0.6 * flash * (abs(u) < 11.2))[:, :, None] * [57, 131, 222]
    impact = (t - 0.22) / 0.134
    gas = np.exp(
        -(((v - 1) / 9) ** 2) - ((np.arange(SHAPE[0]) / AA - (112 - impact * 24)) / 14) ** 2
    )
    glass += (inside * gas)[:, :, None] * [121, 33, 0]
    glass[:, : 4 * AA] = glass[:, -4 * AA :] = 0
    im = Image.fromarray(glass.clip(0, 255).astype("uint8"))

    # One decimal 15 in each of two binary registers. They meet right to left.
    for i in range(5):
        x = x0 - 24 * i
        r = 0.2 + 0.15 * cos(2 * a + 0.55 * i)
        line(im, [(x, 12), (x, 83)], dim(INDIGO, r), 1.4)
        for j in range(14):
            y = 9 + j * 5.9
            for d in (-1, 1):
                line(im, [(x + d * 8.5, y), (x + d * 10.2, y)], dim(INDIGO, 0.36), 0.65)
        for y in (7, 89):
            line(im, [(x - 5.7, y), (x + 5.7, y)], dim(CYAN, 0.44), 1)
            line(im, [(x - 3.6, y), (x + 3.6, y)], dim(WHITE, 0.8), 1)
    label(im, 16, 48, "+", 17, dim(LEMON, 1 - ease((t - 0.48) / 0.13) + incoming))
    arc_flares = []
    for i in range(5):
        x = x0 - 24 * i
        time = (t - 0.22) / 0.134 - i
        collapse = ease((time + 0.74) / 0.74)
        if i < 4:
            radius = 10.5 * (1 - ease((time + 0.22) / 0.29)) + 10.5 * incoming
            for dy, color in ((-25, CYAN), (18, RED)):
                y = y0 + dy * (1 - collapse + incoming)
                orb(im, x, y, radius, color, 1)
        if time < 0:
            continue
        progress = min(1.0, time)
        if i < 4 and rewind < 0.97:

            def jet(p, x=x):
                return x - 24 * p, y0 - 36 * 4 * p * (1 - p)

            points = [jet(progress * j / 42) for j in range(43)]
            line(im, points, dim(RED, 0.8 * (1 - rewind)), 3.25)
            line(im, points, dim(LEMON, 1 - rewind), 1.35)
            if time < 1:
                arc_flares.append((*jet(progress), 9))
            else:
                for pulse in range(3):
                    angle = (time * 0.43 + pulse / 3) % 1
                    arc_flares.append((*jet(angle), 3.5 * (1 - rewind)))
                flare(im, x, y0, 6 * (1 - rewind), GOLD)
        bounce = ease(time / 0.5)
        y = y0 + 19 * bounce
        r = (9.3 + 0.45 * cos(5 * a + i)) * ease(time / 0.3) * (1 - rewind)
        orb(im, x, y, r, INDIGO if i == 0 else GOLD, int(i > 0))
        flare(im, x, y0, 13 * (1 - ease(time / 0.48)), GOLD)
    for x, y, r in arc_flares:
        flare(im, x, y, r, GOLD)
    return finish(im, 0.68)


def primitive(t):
    """The Hasse diagram of the divisors of 30. Three maximal chains run up it."""
    im = Image.new("RGB", SHAPE)
    a = tau * t
    shift = 0.109 * sin(a)
    vertices = {1: (64, 85, 0), 30: (64, 11, 0)}
    for i, p in enumerate((2, 3, 5)):
        angle = pi / 2 + tau * i / 3 + shift
        for s in (-1, 1):
            x = 64 + s * 48 * cos(angle)
            z = s * sin(angle)
            y = 48 - s * 15.25 + 2.75 * z
            vertices[30 // p if s > 0 else p] = (x, y, z)
    # Uniformly spaced chain launches. Each edge multiplies by one prime.
    chains = ((1, 2, 6, 30), (1, 5, 10, 30), (1, 3, 15, 30))
    tracks = []
    for p, (x, y, z) in vertices.items():
        for q, (u, v, w) in vertices.items():
            if q in (2 * p, 3 * p, 5 * p):
                tracks.append(((z + w) / 2, [(x, y), (u, v)]))
    for depth, edge in sorted(tracks):
        line(im, edge, (10, 5, 41), 5.2)
        line(im, edge, (40, 24, 120), 3.9)
        line(im, edge, mix((96, 47, 172), (34, 159, 228), (depth + 1) / 2), 2.4)
        (x, y), (u, v) = edge
        line(im, [(x - 0.65, y - 0.65), (u - 0.65, v - 0.65)], (164, 134, 244), 0.7)
        for j in range(4):
            dot = (j / 4 + t) % 1
            orb(im, between(x, u, dot), between(y, v, dot), 1.35, CYAN)
    lit = {p: 0 for p in vertices}
    flashes = []
    for i, chain in enumerate(chains):
        phase = (3 * t - i) % 3
        if phase > 1.66:
            continue
        for j, (p, q) in enumerate(pairwise(chain)):
            advance = phase * 2.7 - j
            if advance < 0:
                continue
            s = min(advance, 1)
            x, y, _ = vertices[p]
            u, v, _ = vertices[q]
            end = between(x, u, s), between(y, v, s)
            intensity = 1 - ease((advance - 1) / 1.3)
            if intensity:
                line(im, [(x, y), end], dim(GOLD, intensity), 4.3)
                line(im, [(x, y), end], dim(WHITE, intensity), 1.6)
                if advance < 1:
                    flashes.append(end)
            lit[p] = max(lit[p], 1 - ease(advance))
            lit[q] = max(lit[q], 1 - ease(abs(advance - 1)))
    for x, y in flashes:
        flare(im, x, y, 9, GOLD)
    for p, (x, y, z) in sorted(vertices.items(), key=lambda item: item[1][2]):
        target = p in (6, 10, 15)
        r = (11.2 if target else 9.0) + 0.4 * z + 0.4 * lit[p]
        intensity = lit[p]
        color = GOLD if target else CYAN if p in (1, 30) else INDIGO
        if target:
            ring(im, x, y, r + 1.7, mix((151, 33, 18), LEMON, intensity), 1)
            for j in range(4):
                angle = 2 * a + j * pi / 2
                flare(im, x + (r + 1) * cos(angle), y + (r + 1) * sin(angle), 4.4, GOLD)
        orb(im, x, y, r, color, p)
        flare(im, x + 0.67 * r, y - 0.67 * r, 8.5 * intensity, GOLD)
    return finish(im, 0.61)


# The two handles are joined by smoothing the minimum of two tube fields.
# The half turn (x,y,z) ↦ (x,-y,-z) has six fixed points on their common axis.
# Four of those represent the rational branch points of the Bolza curve.
_D = 25
_R = 19
_TUBE = 11
_PX, _PY = np.meshgrid(
    *[(np.arange(n * 2, dtype=np.float32) + 0.5) * 0.5 - n / 2 for n in (128, 96)]
)


def bolza(t, bounded):
    a = tau * t
    roll = -0.38 + 0.18 * sin(a)
    tilt = 0.54 * sin(a - 0.75)
    zoom = 0.945
    x = (_PX * cos(roll) + _PY * sin(roll)) / zoom
    plane_y = (_PY * cos(roll) - _PX * sin(roll)) / zoom
    c, s = cos(tilt), sin(tilt)
    x1 = (x - _D) ** 2
    x2 = (x + _D) ** 2

    def field(y, z, u=x1, v=x2):
        along = ((y * c + z * s) / 1.12) ** 2
        a = (np.sqrt(u + along) - _R) ** 2
        b = (np.sqrt(v + along) - _R) ** 2
        blend = np.maximum(0, 84 - abs(a - b))
        return np.minimum(a, b) - blend**2 / (4 * 84) + (z * c - y * s) ** 2 - _TUBE**2

    depth = np.full_like(x, -32)
    for z in range(24, -26, -2):
        depth[(depth == -32) & (field(plane_y, z) < 0)] = z

    hit = depth > -32
    u, v = x1[hit], x2[hit]
    local_x, y, z = x[hit], plane_y[hit], depth[hit]
    step = 1
    for _ in range(7):
        z += (field(y, z + step, u, v) < 0) * step
        step *= 0.5
    z += step
    d = 0.015
    nx = field(y, z, (local_x + d - _D) ** 2, (local_x + d + _D) ** 2) - field(
        y, z, (local_x - d - _D) ** 2, (local_x - d + _D) ** 2
    )
    ny = field(y + d, z, u, v) - field(y - d, z, u, v)
    nz = field(y, z + d, u, v) - field(y, z - d, u, v)
    length = np.sqrt(nx**2 + ny**2 + nz**2)
    nx, ny, nz = nx / length, ny / length, nz / length

    flat_y = (y * c + z * s) / 1.12
    axis_z = z * c - y * s
    radial = abs(local_x) - _D
    u = np.arctan2(flat_y, radial)
    v = np.arctan2(axis_z, np.hypot(radial, flat_y) - _R)

    dw = np.sin(8 * u + 1.5 * v - 2 * a)
    dv = np.sin(4 * v - a)
    mesh = (np.exp(-22 * dw**2) + np.exp(-28 * dv**2)) * np.clip(abs(local_x) * 0.3, 0, 1)
    hue = np.clip(0.51 + 0.44 * np.sin(0.09 * local_x + a + 1.4 * ny + 1.1 * nz) - 0.18 * ny, 0, 1)
    if bounded:
        shift, main, shine = (1, 0.12, 0.04), (1, 0.67, 0.05), (1, 0.92, 0.5)
    else:
        shift, main, shine = (0.55, 0.02, 1), (0, 0.83, 1), (0.37, 1, 0.99)
    colour = np.array(shift) + (np.array(main) - shift) * hue[:, None]
    light = np.clip(0.76 * nz - 0.58 * ny - 0.26 * nx, 0, 1)
    silk = 0.14 + 0.52 * light + 0.4 * np.exp(-(((ny - 0.65) / 0.18) ** 2))
    glint = 0.25 * mesh + 0.94 * light**28 + 0.83 * (1 - nz) ** 3
    rgb = colour * silk[:, None] + (glint[:, None] * shine)
    rgb += (np.exp(-35 * (ny - 0.77) ** 2) * 0.28)[:, None] * (1, 0.3, 0.5)

    # A scan passes the four rational points in order of increasing model x.
    column = between(-68, 68, ease((t - 0.03) / 0.7))
    band = np.exp(-(((local_x - column) / 4) ** 2))
    rgb += band[:, None] * [0.76, 0.48, 0.07]
    if bounded:
        level = column - local_x
        converted = np.clip((level + 2) / 5, 0, 1) * ease((1 - t) / 0.094)
        thermal = colour * silk[:, None] * [0, 0.47, 0.8] + glint[:, None] * [0.51, 0.96, 1]
        thermal += (silk * 0.74)[:, None] * [0.021, 0.95, 1.0]
        rgb = rgb * (1 - converted[:, None]) + thermal * converted[:, None]
    panel = np.zeros((*_PX.shape, 3), np.uint8)
    panel[hit] = np.clip(rgb * 255, 0, 255)
    im = Image.fromarray(panel).resize(SHAPE, Image.Resampling.BICUBIC)

    def pos(u, v):
        return 64 + zoom * (u * cos(roll) - v * sin(roll)), 48 + zoom * (
            u * sin(roll) + v * cos(roll)
        )

    # Small equatorial marks for the two non-rational branch points.
    for u in (-33, 33):
        ring(im, *pos(u, 0), 2.4, (34, 42, 75), 1.15)
    alpha = ease((1 - t) / 0.094)
    for i, u in enumerate((-55, -17, 17, 55)):
        near = ease((column - u + 4) / 8) * alpha
        if near:
            x, y = pos(u, 0)
            glow = 1 - ease((column - u - 3) / 23)
            orb(im, x, y, 5.6 * near, JADE if bounded else GOLD)
            flare(im, x, y, (6.9 + glow * 6.5) * near, JADE if bounded else GOLD)
            ring(im, x, y, 7 + 3.5 * glow, dim(JADE if bounded else LEMON, near), 1.1)

    grade = ease(min(t - 0.63, 1 - t) / 0.095)
    impulse = ease(min(t, 0.79 - t) / 0.08)
    if impulse:
        radius = sqrt(max(0, (_R + _TUBE) ** 2 - (abs(column) - _D) ** 2)) * 1.12 * c
        impulse *= ease(radius / 6)
        pts = [pos(column, radius * h) for h in (-1, 1)]
        if impulse:
            line(im, pts, dim(JADE if bounded else CYAN, impulse), 0.84)
        for p in (pts[0], pts[-1]):
            flare(im, *p, 6 * impulse, JADE if bounded else CYAN)
    if grade:
        x, y = 110, 77
        if not bounded:
            orb(im, x, y, 14 * grade, (125, 23, 244))
            label(im, x, y, "?", 17 * grade, LEMON)
        else:
            lock_x, lock_y = x, y + 3
            open_gap = (1 - ease((t - 0.72) / 0.095)) * 7
            points = [
                (lock_x + 7.3 * grade * cos(j), lock_y - 6 - grade * 8 * sin(j) - open_gap)
                for j in np.linspace(0, pi, 40)
            ]
            points.insert(0, (lock_x + 7.3 * grade, lock_y))
            points.append((lock_x - 7.3 * grade, lock_y - open_gap))
            line(im, points, dim((8, 37, 45), grade), 7 * grade)
            line(im, points, dim(WHITE, grade), 4 * grade)
            box = xy(lock_x - 13 * grade, lock_y - 7 * grade) + xy(
                lock_x + 13 * grade, lock_y + 11 * grade
            )
            ImageDraw.Draw(im).rounded_rectangle(box, AA * 3, dim(JADE, grade), (6, 39, 55), AA)
            line(
                im,
                [(lock_x - 5, lock_y + 1), (lock_x - 1.4, lock_y + 5), (lock_x + 5.7, lock_y - 2)],
                (3, 28, 41),
                3 * grade,
            )
    return finish(im, 0.51)


def mordell(t):
    return bolza(t, False)


def effective(t):
    return bolza(t, True)


def rotation(yaw, pitch, roll):
    """Local cube axes in camera space, with z increasing toward the screen."""
    c, s = cos(yaw), sin(yaw)
    ry = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    c, s = cos(pitch), sin(pitch)
    rx = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    c, s = cos(roll), sin(roll)
    rz = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    return (rz @ rx @ ry).astype(np.float32)


def crystal(screen, depth, center, axes, r, color):
    """Intersect a bundle of orthographic rays with the three pairs of cube faces."""
    x, y, z = center
    at = np.s_[
        max(0, int((y - r * 1.8) * AA)) : int((y + r * 1.8) * AA) + 1,
        max(0, int((x - r * 1.8) * AA)) : int((x + r * 1.8) * AA) + 1,
    ]
    u, v = np.ogrid[at]
    ray = (
        ((u + 0.5) / AA - y)[:, :, None] * axes[1] + ((v + 0.5) / AA - x)[:, :, None] * axes[0]
    ).astype(np.float32)
    direction = axes[2].copy()
    direction[abs(direction) < 1e-6] = 1e-6
    boundary = np.sign(direction) * r
    enter = (boundary - ray) / direction
    far = (-boundary - ray) / direction
    front = np.min(enter, axis=2)
    mask = (np.max(far, axis=2) <= front) & (front + z > depth[at])
    depth[at][mask] = front[mask] + z

    idx = np.argmin(enter[mask], axis=1)
    normals = (axes * np.sign(direction)).T[idx]
    intensity = np.clip(normals @ [-0.47, -0.65, 0.59], 0.0, 1.0)
    local = (ray[mask] + front[mask, None] * direction) / r
    i = np.arange(len(idx))
    u = local[i, (idx + 1) % 3]
    v = local[i, (idx + 2) % 3]
    bevel = np.maximum(abs(u), abs(v))
    core = np.exp(-4 * (u * u + v * v))
    edge = np.exp(-(((bevel - 0.87) / 0.088) ** 2))
    bevel_shine = np.exp(-(((u + v + 0.45) / 0.27) ** 2))
    crystal_light = 0.18 + 0.56 * intensity + 0.14 * core + 0.39 * edge + 0.18 * bevel_shine
    rgb = crystal_light[:, None] * color
    rgb += (41 * intensity + 48 * intensity**2 + 123 * edge * intensity + 36 * edge)[:, None]
    screen[at][mask] = np.minimum(255, rgb)


def abc(t):
    """Eight unit jewels start as a cube. A ninth turns them into a square."""
    a = t * tau
    screen = np.zeros((SHAPE[1], SHAPE[0], 3), np.uint8)
    depth = np.full(screen.shape[:2], -100, np.float32)
    progress = ease((t - 0.165) / 0.295) - ease((t - 0.839) / 0.161)
    material = mix((6, 148, 255), (198, 27, 244), progress)
    expansion = sin(pi * progress)
    cube_axes = rotation(0.63 + 0.43 * sin(a), 0.46 + 0.18 * sin(2 * a), -0.11 + 0.08 * cos(a))
    square_axes = rotation(0.14 * sin(a), 0.18 * cos(a), -0.18 * sin(a))
    orient = rotation(
        between(0.63 + 0.43 * sin(a), 0.14 * sin(a), progress),
        between(0.46 + 0.18 * sin(2 * a), 0.18 * cos(a), progress),
        between(-0.11 + 0.08 * cos(a), -0.18 * sin(a), progress),
    )
    # Match eight corners to eight sites around the rim by cyclic order.
    vertices = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)])

    def polar(point):
        x, y, _ = rotation(0.76, 0.62, -0.08) @ point
        return np.arctan2(y, x)

    rim = [(-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)]
    for start, (i, j) in zip(sorted(vertices, key=polar), rim):
        initial = np.array([36.0, 35.0, 0.0]) + cube_axes @ start * 9.25
        end = np.array([64.0, 35.0, 0.0]) + square_axes @ np.array([i, j, 0]) * 18.8
        p = between(initial, end, progress)
        p += np.array([i * 12, j * 4, 0]) * expansion
        crystal(screen, depth, p, orient, between(8.85, 8.9, progress) - 1.3 * expansion, material)
    bonus_axes = rotation(
        between(-0.7 + 2 * sin(a), 0.14 * sin(a), progress),
        between(0.42 + 0.47 * cos(a), 0.18 * cos(a), progress),
        between(0.355 - 0.4 * cos(a), -0.18 * sin(a), progress),
    )
    bonus = np.array([between(105, 64, progress), 35 - 9 * expansion, 37 * expansion])
    crystal(screen, depth, bonus, bonus_axes, 8.9 + 2 * expansion, (255, 129, 0))

    im = Image.fromarray(screen)
    # The glow of the arriving ninth cube hits the eight rim tiles in turn.
    impact = 1 - ease(abs(t - 0.445) / 0.105)
    if impact:
        for i, j in rim:
            x, y, _ = square_axes @ np.array([i, j, 0]) * (8 + 16 * (1 - impact))
            flare(im, 64 + x, 35 + y, 7.7 * impact, GOLD)
    label(im, 77, 35, "+", 13 * (1 - ease(progress / 0.28)), LEMON)
    flare(im, *bonus[:2], 5 + 4 * expansion, GOLD)
    reduce = ease((t - 0.586) / 0.107) - ease((t - 0.846) / 0.091)
    # Read off each prime once, regardless of its exponent in the product.
    old = 1 - ease(reduce / 0.22)
    new = ease((reduce - 0.78) / 0.22)
    slide = ease((reduce - 0.23) / 0.54)
    label(im, between(20, 18, slide), 82, "2", 18, CYAN)
    label(im, between(101, 65, slide), 82, "3", 18, (255, 116, 255))
    if old:
        label(im, 32, 76, "3", 10, dim(CYAN, old))
        label(im, 113, 76, "2", 10, dim((255, 116, 255), old))
        label(im, 47, 82, "+", 13, dim(WHITE, old))
        label(im, 64, 82, "1", 18, dim(LEMON, old))
        label(im, 82, 82, "=", 10, dim(WHITE, old))
    if new:
        label(im, 88, 82, "=", 10, dim(WHITE, new))
        label(im, 41, 82, "×", 14, dim(WHITE, new))
        label(im, 109, 82, "6", 19, dim(JADE, new))
    return finish(im, 0.54)


def chebyshev(value):
    """p(S) = T7(2S/7 - 1), a rational polynomial mapping [0,7] onto [-1,1]."""
    u = value * (2 / 7) - 1
    return u * (u * u * (u * u * (64 * u * u - 112) + 56) - 7)


@lru_cache(64)
def metal(word, h):
    m = lettering(word, h)
    mask = Image.new("L", (m.width + 10, m.height + 16))
    mask.paste(m, (5, 5))
    base = np.asarray(mask.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255
    dy, dx = np.gradient(base)
    alpha = np.asarray(mask) / 255
    sheen = (dy - dx * 0.52) * 6.4
    return alpha, sheen


def chrome(im, x, y, word, h, color, phase, strength=1):
    if strength <= 0:
        return
    alpha, sheen = metal(word, h * AA)
    w = alpha.shape[1]
    left = round(x * AA - w / 2)
    top = round(y * AA - alpha.shape[0] / 2)
    box = (left, top, left + w, top + alpha.shape[0])
    tx = np.arange(w)[None, :]
    ty = np.arange(len(alpha))[:, None]
    value = (tx * 0.55 + ty) / (h * AA)
    lustre = 0.22 + 0.71 * (0.5 + 0.5 * np.cos(value * 5 - phase)) ** 3
    shine = 0.36 + 0.34 * np.cos(value * 2.5 + phase) + sheen + lustre * 0.44
    rgb = np.clip(shine + 0.4, 0.075, 1.3)[:, :, None] * color
    rgb += np.clip(shine - 0.4, 0, 1)[:, :, None] * 165
    rgb += np.exp(-(((value - 1.6 + 0.42 * sin(phase)) / 0.082) ** 2))[:, :, None] * 135
    base = np.array(im.crop(box), np.float32)
    ghost = np.roll(alpha, 6, axis=0)[:, :, None]
    base += ghost * dim(color, 0.26 * strength)
    m = alpha[:, :, None] * strength
    im.paste(Image.fromarray((base * (1 - m) + m * rgb).clip(0, 255).astype("uint8")), (left, top))


def sum(t):
    """A worked example of p(X+Y) restricted to Y=0."""
    a = t * tau
    sample_y = pi * (1 - ease((t - 0.298) / 0.352) + ease((t - 0.904) / 0.096))
    focus = ease((t - 0.22) / 0.07) - ease((t - 0.87) / 0.09)
    retract = ease((t - 0.691) / 0.126) - ease((t - 0.878) / 0.116)
    origin = 78 - 15 * retract
    lateral = 15 * cos(a + 0.38) * (1 - retract)
    height = 12 + 8 * retract
    limit = 1 - retract
    span = 102 + 12 * retract

    def project(u, v):
        h = chebyshev(3.5 * (u + v))
        return 64 + (u - 0.5) * span + (v - 0.5) * lateral, origin - 33 * v - height * h

    # For each screen column, rasterize projected meridians from back to front.
    # The z-buffer stores the smallest visible Y, including distant folds.
    depth = np.full(SHAPE[::-1], 301, dtype=np.int16)
    x = (np.arange(SHAPE[0], dtype=np.float32) + 0.5) / AA
    v = np.arange(301, dtype=np.float32)[:, None] / 300
    u = (x - 64 - (v - 0.5) * lateral) / span + 0.5
    _, row = project(u, v)
    row = (row * AA).astype(int)
    left, right = row[:-1], row[1:]
    lo, hi = np.minimum(left, right), np.maximum(left, right)
    valid = (u[:-1] >= 0) & (u[:-1] <= 1) & (v[:-1] <= limit)
    for i in range(1 + np.max((hi - lo)[valid])):
        d, ii = np.nonzero((hi - lo >= i) & valid)
        np.minimum.at(depth, (lo[d, ii] + i, ii), d)
    mask = depth < 301
    d = depth[mask] / 300
    _, cols = np.nonzero(mask)
    u = (x[cols] - 64 - (d - 0.5) * lateral) / span + 0.5
    signal = chebyshev(3.5 * (u + d))
    hue = (0.79 * d + 0.235 * signal + 0.17 * np.sin(5 * u + a)).clip(0, 1)
    palette = np.array(
        [[10, 255, 180], [0, 167, 255], [86, 45, 255], [229, 33, 187], [254, 62, 43]]
    )
    rgb = np.stack([np.interp(hue, np.linspace(0, 1, 5), ramp) for ramp in palette.T], axis=1)
    strength = np.maximum(0.22, 0.51 + 0.32 * signal)
    grid = np.maximum(
        np.exp(-15 * np.sin(17 * pi * u) ** 2), np.exp(-16 * np.sin(17 * pi * d) ** 2)
    )
    strength += 0.53 * grid
    strength *= 1 - focus * 0.76 * (d * 3.5 < sample_y)
    array = np.zeros((SHAPE[1], SHAPE[0], 3), np.uint8)
    array[mask] = np.minimum(255, rgb * strength[:, None] + (55 * grid * strength)[:, None])
    im = Image.fromarray(array)

    if focus:
        v = sample_y / 3.5
        path = list(zip(*project(np.linspace(0, 1, 185), v)))
        line(im, path, dim((109, 23, 41), focus), 5.8 * focus)
        line(im, path, dim(GOLD, focus), 4.4 * focus)
        line(im, path, dim(WHITE, focus), 1.64 * focus)
        tip = ease((t - 0.3) / 0.53)
        flare(im, *project(tip, v), 10 * focus, GOLD)
    if focus < 1:
        flare(im, *project(np.e / 3.5, pi / 3.5), 10.8 * (1 - focus), LEMON)

    equation = ease((t - 0.19) / 0.069) - ease((t - 0.916) / 0.066)
    zero = ease((t - 0.643) / 0.045)
    shrink = ease((t - 0.725) / 0.077)
    chrome(im, 26, 16, "e", 22, CYAN, a, 1 - equation)
    chrome(im, 64, 16, "+", 16, LEMON, a, 1 - equation)
    chrome(im, 100, 16, "π", 22, (255, 80, 188), a, 1 - equation)
    chrome(im, 16 + 25 * shrink, 16, "p", 20, WHITE, a, equation)
    chrome(im, 31 + 26 * shrink, 16, "(", 23, LEMON, a, equation)
    chrome(im, 48 + 24 * shrink, 16, "X", 20, CYAN, a, equation)
    chrome(im, 69, 16, "+", 14, WHITE, a, equation * (1 - shrink))
    chrome(im, 91, 16, "Y", 20, VIOLET, a, equation * (1 - zero))
    chrome(im, 91, 16, "0", 20, VIOLET, a, equation * zero * (1 - shrink))
    chrome(im, 108 - 17 * shrink, 16, ")", 23, LEMON, a, equation)
    return finish(im, 0.65)


def draw(key, t):
    return {
        "factorial": factorial,
        "primitive": primitive,
        "mordell": mordell,
        "effective": effective,
        "abc": abc,
        "sum": sum,
    }[key](t)
