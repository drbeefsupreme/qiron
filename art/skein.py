"""Orthographic ray casting for the two Khovanov cutaways, in panel pixels."""

from functools import lru_cache
from math import cos, sin, tau
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AA = 3
FRAMES = 160
START = 24
KINDS = ("lasagna", "tori")
X, Y = np.meshgrid(*[(np.arange(n * AA, dtype=np.float32) + 0.5) / AA - n / 2 for n in (128, 96)])
S, SADDLE = 51, 26
WHITE = np.array([1, 1, 1], np.float32)
SUN = np.array([1, 0.51, 0.045], np.float32)


def turn(x, y, a):
    return x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)


def profile(s):
    """w² = (O²-v²)(v²-I) / k². I has two simple zeros, the Morse saddles."""
    h = (s / S) ** 2
    outer = 16 + 26 * np.exp(-3.5 * (h + 0.001) ** 1.5) + 6 * h**10
    inner2 = 17**2 * (1 - (s / SADDLE) ** 2)
    # Fix the tube's depth independently of its width on screen.
    mid = (outer**2 + inner2) / 2
    peak = (mid + np.hypot(mid, 4)) / 2
    k = np.sqrt((outer**2 - peak) * (peak - inner2)) / (13 + 4 * h**2 + 4 * h**10)
    return outer, inner2, k


def section(s, angle, sign):
    """Parametrize the very same quartic used for depth and lighting.

    Before/after the saddles the signs give antipodes on a single oval
    (period 2π). Between them each sign selects a component (period π).
    """
    outer, i, k = profile(s)
    c, b = np.cos(angle), np.sin(angle)
    if i <= 0:
        v = outer * c
        w = outer * b * np.sqrt(v**2 - i) / k
    else:
        v = np.sqrt(i + (outer**2 - i) * c**2)
        w = (outer**2 - i) * c * b / k
    return sign * v, sign * w


def trace(field, x, y, near, far):
    """First intersection. A ray through an open cuff can see the inside wall."""
    step = 1.0
    z = np.full_like(x, -100)
    last = field(x, y, near)
    for d in np.arange(near - step, far - step, -step, dtype=np.float32):
        value = field(x, y, d)
        hit = (z == -100) & (last * value <= 0)
        z[hit] = d
        last = value
    keep = z > -100
    x, y, z = x[keep], y[keep], z[keep]
    lo = field(x, y, z)
    for _ in range(8):
        step *= 0.5
        z += step * (lo * field(x, y, z + step) > 0)
    z += step / 2
    d = 0.03
    nx = field(x + d, y, z, False) - field(x - d, y, z, False)
    ny = field(x, y + d, z, False) - field(x, y - d, z, False)
    nz = field(x, y, z + d, False) - field(x, y, z - d, False)
    length = np.sqrt(nx**2 + ny**2 + nz**2).clip(1e-6)
    depth = np.full_like(keep, -100, dtype=np.float32)
    depth[keep] = z
    return keep, depth, (nx / length, ny / length, nz / length)


def band(value, width):
    return np.exp(-((value / width) ** 2))


def shade(normal, tone, grid):
    nx, ny, nz = normal
    inner = nz < 0
    # Hue varies along a continuous spectrum, with a coloured grazing reflection.
    palette = np.array(
        [
            [0, 0.95, 0.86],
            [0, 0.64, 1],
            [0.15, 0.16, 1],
            [0.55, 0.10, 1],
            [1, 0.03, 0.49],
            [1, 0.14, 0.2],
        ],
        np.float32,
    )
    hue = np.clip(tone + 0.42 * nx + 0.25 * ny, 0, 4.999)
    i = hue.astype(int)
    tint = palette[i] + (palette[i + 1] - palette[i]) * (hue - i)[:, None]
    light = (0.81 * nz - 0.56 * ny - 0.18 * nx).clip(0, 1)
    rim = (1 - abs(nz)) ** 2
    body = 0.11 + 0.72 * light + 0.34 * grid
    body[inner] *= 0.49
    rgb = body[:, None] * tint
    rgb += (0.72 * rim + 0.61 * light**34 + 0.14 * grid * light)[:, None] * [0.69, 0.94, 1]
    rgb += band(ny - 0.66, 0.13)[:, None] * tint * 0.52
    return rgb


def light_trail(rgb, depth, points, strength=1):
    for i, (x, y, z) in enumerate(points):
        u = round((x + 64) * AA)
        v = round((y + 48) * AA)
        if not (0 <= u < X.shape[1] and 0 <= v < X.shape[0]):
            continue
        power = 1 - i / len(points)
        r = 8 * AA
        box = np.s_[max(0, v - r) : v + r, max(0, u - r) : u + r]
        dx, dy = X[box] - x, Y[box] - y
        d2 = dx**2 + dy**2
        visible = (0.32 + 0.68 * ramp((z + 4 - depth[box]) / 4)) * power * strength
        rgb[box] += (np.exp(-d2 / (4 * power)) * visible)[:, :, None] * SUN * 1.3
        if i == 0:
            star = (band(dx, 0.55) + band(dy, 0.55)) * np.exp(-d2 / 22)
            rgb[box] += (visible * (star * 2.4 + np.exp(-d2 / 20)))[:, :, None] * SUN
            rgb[box] += (visible * np.exp(-d2 / 7))[:, :, None] * WHITE * 2.5


def ramp(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def ball(rgb, x, y, label, alpha):
    """A labelled local state drawn as a glass sphere."""
    if not alpha:
        return
    radius = 16 if label == "1" else 20
    u, v = (X - x) / radius, (Y - y) / radius
    r = np.hypot(u, v)
    z = np.sqrt(np.maximum(0, 1 - r**2))
    halo = band(1 - r, 0.18)
    sheen = band(z - 0.27, 0.23)
    gloss = np.exp(-((u + 0.47) ** 2 + (v + 0.64) ** 2) / 0.026)
    glow = 0.57 * halo + 0.62 * sheen + 0.09 * (1 - z)
    blue = (0.3 + 0.7 * r**4)[:, :, None] * [0.055, 0.05, 0.41]
    glass = blue + glow[:, :, None] * [0.24, 0.7, 1] + gloss[:, :, None] * [1.5, 1.5, 1.2]
    inside = ramp((1.04 - r) * 12) * alpha
    rgb *= (1 - inside)[:, :, None]
    rgb += glass * inside[:, :, None] + (halo * alpha)[:, :, None] * [0.3, 0.11, 0.13]
    mask = Image.new("L", X.shape[::-1])
    font = ImageFont.truetype(
        str(Path(__file__).resolve().parents[1] / "priv/static/archivo-black.ttf"), 20 * AA
    )
    ImageDraw.Draw(mask).text(
        ((64 + x) * AA, (48 + y + 0.4) * AA), label, anchor="mm", font=font, fill=255
    )
    ink = np.asarray(mask) / 255
    rgb += (ink * alpha)[:, :, None] * [1.4, 1.2, 0.54]


def handle(t):
    a = tau * t
    roll = -0.23 + 0.09 * sin(a)
    tilt = 0.37 * cos(a + 0.6)
    frame = FRAMES * t
    sweep = np.clip(frame - START - S, -S, S)
    yaw = 0.76 * ramp((frame - 23) / 40) * ramp((126 - frame) / 23)
    yaw += 0.21 * (ramp(min(frame, 40 - frame) / 12) - ramp(min(frame - 117, FRAMES - frame) / 12))
    offset = sin(yaw * 3.4) * 3
    flare = 0.46 / S
    scale = 0.952
    x, y = turn(X / scale, Y / scale, -roll)

    def coords(x, y, z):
        s = (x - offset - z * sin(yaw)) / (cos(yaw) * (1 - flare * z))
        v, w = turn(y, z, -tilt)
        return s, v, w

    def field(x, y, z, clip=True):
        s, v, w = coords(x, y, z)
        o, i, k = profile(s.clip(-S - 1, S + 1))
        return np.where(clip & (abs(s) > S), np.nan, (v**2 - o**2) * (v**2 - i) + (k * w) ** 2)

    mask, depth, normal = trace(field, x, y, 33, -33)
    s, v, w = coords(x[mask], y[mask], depth[mask])
    o, i, k = profile(s)
    phase = np.arctan2(k * w, v**2 - 0.5 * (o**2 + i))
    mesh = np.maximum(band(np.sin(4 * phase), 0.15), band(np.sin(8 * np.pi * s / S), 0.21))
    surface = shade(normal, 2.4 + 2.5 * v / 40 + 0.92 * np.sin(0.08 * s + a), mesh)
    edge = abs(s) - S
    surface += band(edge, 2.4)[:, None] * [0.5, 0.28, 0.91]
    surface += band(edge, 1.25)[:, None] * [0.9, 1.0, 1.0]

    strength = ramp(min(frame, FRAMES - frame) / 7)
    dist = s - sweep
    surface *= (1 - 0.68 * strength * band(dist, 4))[:, None]
    rgb = np.zeros((*X.shape, 3), np.float32)
    rgb[mask] = surface

    def project(s, v, w):
        y, z = turn(v, w, tilt)
        x, y = turn(offset + s * cos(yaw) * (1 - flare * z) + z * sin(yaw), y, roll)
        return x * scale, y * scale, z

    def particle(angle, sign):
        return project(sweep, *section(sweep, angle, sign))

    # One cut by a level surface, seen through the translucent walls.
    # Keep the back of the ring legible against a cyan highlight, even at 1:1.
    rings = Image.new("L", X.shape[::-1])
    back = ImageDraw.Draw(rings)
    near = Image.new("L", X.shape[::-1])
    front = ImageDraw.Draw(near)
    pair = abs(sweep) < SADDLE
    for sign in [-1, 1] if pair else [1]:
        x, y, z = particle(np.linspace(0, tau / 2 if pair else tau, 360), sign)
        for u, v, d in zip((x + 64) * AA, (y + 48) * AA, z):
            ui, vi = int(u), int(v)
            if 0 <= ui < X.shape[1] and 0 <= vi < X.shape[0]:
                back.ellipse((ui - 2, vi - 2, ui + 2, vi + 2), fill=255)
                if d > depth[vi, ui] - 2.5:
                    front.ellipse((ui - 3, vi - 3, ui + 3, vi + 3), fill=255)
    bloom = strength * np.asarray(near.filter(ImageFilter.GaussianBlur(2.5 * AA))) / 255
    contrast = strength * np.asarray(rings.filter(ImageFilter.GaussianBlur(1.2 * AA))) / 255
    bright = strength * np.asarray(near) / 255
    dim = strength * np.asarray(rings) / 255
    rgb *= (1 - 0.99 * np.minimum(1, contrast * 2.3 + bloom * 1.2))[:, :, None]
    rgb += bloom[:, :, None] * [1.7, 0.26, 0.025]
    rgb += np.maximum(bright[:, :, None] * [1.25, 0.92, 0.36], dim[:, :, None] * [1.0, 0.39, 0.025])

    # Two lights orbit the same section. On the handle they take separate legs.
    angle = tau * (frame - (START + S - SADDLE)) / (2 * SADDLE)
    for sign in (-1, 1):
        points = list(zip(*particle(angle - tau * np.arange(17) / 136, sign)))
        light_trail(rgb, depth, points, strength)
    ball(rgb, *turn(-43, 0, roll), "1", ramp(min(frame, 30 - frame) / 7))
    ball(rgb, *turn(39, 0, roll), "2X", ramp(min(frame - 121, FRAMES - frame) / 8))
    return rgb


def tori(t):
    """Parallel translates along the normal to their common equatorial plane."""
    a = t * tau
    roll = -0.21 + 0.14 * sin(a)
    tilt = 0.405 + 0.05 * cos(a)
    x, y = turn(X, Y, -roll)
    R, r = 39, 9.2

    def field(x, y, z, clip=True):
        along, up = turn(z, y, -tilt)
        return (np.hypot(x, along) - R) ** 2 + up**2 - r**2

    rgb = np.zeros((*X.shape, 3), np.float32)
    depth = np.full_like(X, -100)
    paths = []
    for sign in (-1, 1):
        offset = sign * (15.8 - 1.25 * cos(a))
        mask, dist, normal = trace(field, x, y - offset, 53, -53)
        front = dist - offset * np.tan(tilt)
        mask &= front > depth
        depth[mask] = front[mask]
        along, up = turn(dist[mask], y[mask] - offset, -tilt)
        u = np.arctan2(along, x[mask])
        v = np.arctan2(up, np.hypot(x[mask], along) - R)
        nx, ny, nz = normal
        # Re-sample normals after the other torus occludes part of this one.
        select = mask[dist > -100]
        mesh = np.maximum(band(np.sin(14 * u), 0.21), band(np.sin(4 * v), 0.18))
        surface = shade(
            (nx[select], ny[select], nz[select]),
            2.4 + 1.9 * sign + 0.78 * np.sin(4 * u + a + v),
            mesh,
        )
        route = (sign * u - a + np.pi / 8) % (tau / 8) - np.pi / 8
        edge = np.abs(v) * 0.18
        arrow = route - 0.1 + edge
        surface *= (1 - 0.71 * band(v, 0.55))[:, None]
        brightness = np.maximum(band(v, 0.115), band(arrow, 0.04) * (abs(v) < 0.55))
        surface += brightness[:, None] * [1.5, 1.16, 0.46]
        surface += band(v, 0.26)[:, None] * [0.21, 0.10, 0]
        rgb[mask] = surface
        # Mark the same meridian with the same sense on both copies.
        u = np.pi / 2 + 0.37 * cos(a)
        v = 3 * a - np.arange(24) * 0.07
        radius = R + r * np.cos(v)
        z, y1 = turn(radius * sin(u), r * np.sin(v), tilt)
        x1, y1 = turn(radius * cos(u), y1 + offset, roll)
        paths.append(list(zip(x1, y1, z - offset * np.tan(tilt))))
    for path in paths:
        light_trail(rgb, depth, path)
    return rgb


def render(t, kind="lasagna"):
    rgb = {"lasagna": handle, "tori": tori}[kind](t)
    rgb = rgb.clip(0, 1).reshape(96, AA, 128, AA, 3).mean(axis=(1, 3))
    return Image.fromarray((rgb * 255).round().astype("uint8"))


@lru_cache(None)
def colour_table(base):
    """Use one palette for both loops so the SD and flash renderings agree."""
    samples = [(key, t) for key in KINDS for t in (0.1, 0.32, 0.48, 0.71, 0.86)]
    swatches = Image.new("RGB", (128, 96 * len(samples)))
    for i, (key, t) in enumerate(samples):
        swatches.paste(render(t, key), (0, i * 96))
    extra = swatches.quantize(256 - len(base) // 3).getpalette()
    table = Image.new("P", (1, 1))
    table.putpalette(base + bytes(extra))
    return table


def draw(key, t, base):
    return render(t, key).quantize(palette=colour_table(base), dither=Image.Dither.NONE)
