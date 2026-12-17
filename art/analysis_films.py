"""Analysis cutaways for Qyron. Native screen units throughout, 2× spatial sampling."""

from functools import lru_cache
from math import cos, pi, sin, tau
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

KINDS = ("bound", "strip", "critical", "forced", "unforced", "operator")
SIZE = (256, 192)
XX, YY = np.meshgrid(*[(np.arange(i, dtype=np.float32) + 0.5 - i / 2) / 2 for i in SIZE])
GOLD = np.array((1.0, 0.53, 0.025))
MINT = np.array((0.0, 0.98, 0.81))
BLUE = np.array((0.06, 0.26, 1.0))
PINK = np.array((1.0, 0.018, 0.32))
LILAC = np.array((0.62, 0.085, 1.0))
CYAN = np.array((0.0, 0.74, 1.0))


def smooth(t):
    u = np.clip(t, 0, 1)
    return u * u * (3 - 2 * u)


def mix(a, b, u):
    return a + (b - a) * np.asarray(u)[..., None]


def bell(x, width=1):
    return np.exp(-((x / width) ** 2))


def view(x, y, z, altitude=0, bank=0):
    """World up is y, z towards the lens. Return centered screen coordinates and depth."""
    v = z * sin(altitude) - y * cos(altitude)
    return (
        x * cos(bank) - v * sin(bank),
        x * sin(bank) + v * cos(bank),
        z * cos(altitude) + y * sin(altitude),
    )


def rgb(values):
    return Image.fromarray((values * 255).clip(0, 255).round().astype(np.uint8))


def glow(values, amount=0.6):
    highlights = rgb((values - 0.46).clip(min=0) * 1.8)
    bloom = np.asarray(highlights.filter(ImageFilter.GaussianBlur(4.5)), dtype=np.float32)
    return rgb(values + amount * bloom / 255)


@lru_cache(None)
def stencil(r):
    u = np.arange(-r, r + 1)
    x, y = np.meshgrid(u, u)
    inside = x**2 + y**2 <= (r + 0.7) ** 2
    return x[inside].astype(np.int32), y[inside].astype(np.int32)


class Sculpture:
    """Z-buffered 3D spheres. Closely spaced samples form tubes of variable radius."""

    def __init__(self):
        self.depth = np.full(256 * 192, -200, dtype=np.float32)
        self.colour = np.zeros((256 * 192, 3), np.float32)

    def tube(self, position, radius, tint, emission=0):
        x, y, z = position
        x, y, z, r, e = np.broadcast_arrays(x, y, z, radius, emission)
        colour = np.broadcast_to(tint, x.shape + (3,)).reshape(-1, 3)
        x, y, z, r, e = [p.astype(np.float32).ravel() for p in (x, y, z, r, e)]
        x = x * 2 + 127.5
        y = y * 2 + 95.5
        ox, oy = stencil(int(np.ceil(2 * r.max())))
        u = np.rint(x).astype(np.int32)[:, None] + ox
        v = np.rint(y).astype(np.int32)[:, None] + oy
        dx = (u.astype(np.float32) - x[:, None]) * 0.5
        dy = (v.astype(np.float32) - y[:, None]) * 0.5
        square = r[:, None] ** 2 - dx**2 - dy**2
        valid = (square > 0) & (u >= 0) & (v >= 0) & (u < 256) & (v < 192)
        owner, footprint = np.nonzero(valid)
        pixel = v[valid] * 256 + u[valid]
        height = np.sqrt(square[valid])
        closest = z[owner] + height
        np.maximum.at(self.depth, pixel, closest)
        keep = self.depth[pixel] == closest
        pixel, owner = pixel[keep], owner[keep]
        length = r[owner]
        n = (owner, footprint[keep])
        nx, ny, nz = dx[n] / length, dy[n] / length, height[keep] / length
        diffuse = np.maximum(0, nz * 0.72 - ny * 0.60 - nx * 0.35)
        sheen = (nz * 0.85 - ny * 0.46 - nx * 0.25).clip(0, 1) ** 13
        rim = (1 - nz) ** 2
        brightness = 0.12 + diffuse * 0.82 + 0.32 * rim + 0.12 * ny.clip(0, 1)
        light = (0.015 + 0.73 * sheen + 0.28 * rim) * colour[owner].max(axis=1) + e[owner]
        self.colour[pixel] = colour[owner] * brightness[:, None] + light[:, None] * [0.85, 0.96, 1]

    def pixels(self):
        return self.colour.reshape((192, 256, 3))


def unforced(t):
    # Symmetry of the profile in figures 1–3, Appendix C, Alpöge–Buckmaster.
    # The two layers are related by a half turn about x. One model period
    # turns each spiral through 2π/19 in opposite directions.
    sculpture = Sculpture()
    steps = 12 * t
    bank = -0.23 + 0.23 * sin(tau * t)
    altitude = 0.17 + (pi / 2 - 0.17) * (0.5 - 0.5 * cos(tau * t)) ** 1.8
    scale = 1.07 - 0.205 * sin(altitude) ** 2
    arms = np.arange(19)[:, None]
    u = np.linspace(0, 1, 195)
    for sign in (1, -1):
        # Curved stalk, broadening annulus, small whirl at each tip.
        radius = (12.2 + 35 * u**2.4) * scale
        y = sign * (6.2 + 31 * (1 - u) ** 3)
        phi = sign * (tau * (arms + steps) / 19 + 0.2 * u + 1.14 * u**3)
        size = scale * (1.58 + 1.05 * u**2)
        pigment = mix(BLUE if sign == 1 else LILAC, MINT if sign == 1 else PINK, u)
        pulse = bell(np.sin(pi * (u * 1.21 - steps * 0.5)), 0.31)
        light = 0.31 * pulse
        sculpture.tube(
            view(radius * np.cos(phi), y, radius * np.sin(phi), altitude, bank),
            size,
            pigment,
            light,
        )
        p = phi[:, -1:]
        tip = np.linspace(-0.42, 4.4, 80)
        turn = 3 * (1 - (tip + 0.42) / 5.8)
        x = scale * (49 + turn * np.sin(tip))
        z = sign * scale * turn * (1 - np.cos(tip))
        pos = view(
            x * np.cos(p) - z * np.sin(p), sign * 6.2, x * np.sin(p) + z * np.cos(p), altitude, bank
        )
        sculpture.tube(pos, 1.6, mix(pigment[-1], GOLD, (tip + 0.42) / 4.82), 0.08)
    return glow(sculpture.pixels(), 0.36)


def forced(t):
    # A snapshot of the streamline model dr/dq = -r, dz/dq = 2z.
    # As in figure 1, exaggerate the anisotropy for the finite screen.
    scene = Sculpture()
    t = (t + 0.20) % 1
    u = smooth(t / 0.86) * smooth((1 - t) / 0.14)
    scale = np.exp(-0.92 * u)
    climb = 4 * t**1.6
    bank = 0.46 + 0.12 * sin(tau * t) - 0.19 * u
    altitude = 0.43 + 0.18 * sin(tau * t)
    angle = np.linspace(0, tau, 528)
    # The inner ring measures the width of the bright core. A second,
    # stationary scale makes the contraction visible even on a close-up.
    for ratio, tint in ((1.0, CYAN), (scale, MINT)):
        r = 56 * ratio
        colour = mix(LILAC, tint, 0.5 + 0.5 * np.cos(7 * angle - 3 * tau * t))
        scene.tube(
            view(r * np.cos(angle), 0, r * np.sin(angle), altitude, bank), 0.98, colour * 0.68
        )
    for sign in (1, -1):
        age = np.linspace(np.log(scale), 2.0, 684)
        z = sign * 0.79 * np.exp(2 * age) * scale**0.18
        r = 55 * np.exp(-age) * scale
        theta = (np.arange(5)[:, None] + 0.19 * sign + climb) * tau / 5 + (3.4 + 1.2 * u) * age
        pos = view(r * np.cos(theta), z, r * np.sin(theta), altitude, bank)
        tracer = bell(np.sin(pi * (age - climb)), 0.17)
        core = smooth((age + 0.1) / 0.2)
        outside = mix(LILAC, BLUE, 0.5 + 0.5 * np.sin(7 * age - 1.5 * tau * climb))
        pigment = mix(
            CYAN if sign == 1 else BLUE, GOLD if sign == 1 else PINK, smooth((age - 0.2) / 1)
        )
        pigment = mix(0.68 * outside, pigment, core)
        pigment = mix(pigment, GOLD, tracer)
        radius = 1.0 + scale**0.5 * (0.95 * core + 0.6 * tracer)
        scene.tube(pos, radius, pigment, 0.02 + 0.59 * tracer)
    return glow(scene.pixels(), 0.53)


@lru_cache(None)
def label(text, width, height):
    font = ImageFont.truetype(
        str(Path(__file__).resolve().parents[1] / "priv/static/archivo-black.ttf"), 100
    )
    left, top, right, bottom = font.getbbox(text)
    mask = Image.new("L", (right - left, bottom - top))
    ImageDraw.Draw(mask).text((-left, -top), text, font=font, fill=255)
    return (
        np.asarray(
            mask.crop(mask.getbbox()).resize((width * 2, height * 2), Image.Resampling.LANCZOS),
            dtype=np.float32,
        )
        / 255
    )


def write(values, text, x, y, width, height, tint, power=1):
    u, v = int(128 + x * 2) - width, int(96 + y * 2) - height
    mask = label(text, width, height)
    values[v : v + 2 * height, u : u + 2 * width] += mask[..., None] * np.asarray(tint) * power


def star(x, y, radius, tint=GOLD):
    u, v = (XX - x) / radius, (YY - y) / radius
    d = u * u + v * v
    flare = (bell(u, 0.21) + bell(v, 0.21)) * np.exp(-d / 5)
    value = np.exp(-d / 1.5) + 0.65 * flare
    return value[..., None] * tint + np.exp(-2 * d)[..., None] * 1.45


def bound(t):
    # 125 identical lamps resolve the two rounded percentages without interpolation.
    # The extra 32 light in sequence; only the two steady values receive labels.
    expansion = smooth((t - 0.24) / 0.26) * smooth((0.97 - t) / 0.12)
    angle = tau * t

    def shift(u):
        return 0.052 * u + 0.14 * np.sin(angle * 2 + u * 0.43) + 0.25 * sin(angle)

    k = np.arange(125)
    row, col = k % 5, k // 5
    phi = col * tau / 25 + shift(row)
    a = 39 + 4.7 * row
    b = 23.5 + 5.2 * row
    x, y = a * np.sin(phi), -b * np.cos(phi)
    z = np.zeros_like(phi)
    lights = Sculpture()
    on = k < 52 + round(32 * expansion)
    tint = mix(np.array((0.21, 0.09, 0.56)), mix(CYAN, MINT, row / 4), on)
    warm = mix(PINK, GOLD, row / 4)
    tint = mix(tint, warm, on & (k >= 52))
    highlight = np.where(on, 0.065 + 0.33 * bell(np.sin((phi - angle * 2) / 2), 0.24), 0.0)
    lights.tube((x, y, z), 2.04, tint, highlight)
    values = lights.pixels()
    # The iris is a ruled surface between two nested ellipses. Invert the
    # radial parameter at each pixel to keep the grooves under the lamps.
    r = np.hypot(XX / 39, YY / 23.5)
    u = ((r - 1) * 6).clip(-1, 5)
    for _ in range(3):
        a, b = 39 + 4.7 * u, 23.5 + 5.2 * u
        xx, yy = (XX / a) ** 2, (YY / b) ** 2
        u = np.clip(u + (xx + yy - 1) / (1e-6 + 2 * (4.7 * xx / a + 5.2 * yy / b)), -1, 5)
    azimuth = np.arctan2(XX / a, -YY / b)
    lamina = 25 * (azimuth - shift(u))
    groove = 0.52 + 0.48 * np.cos(lamina + 1.82)
    shine = bell(np.sin(azimuth - angle), 0.34)
    brass = mix(BLUE, LILAC, np.sin(azimuth * 2 + angle) * 0.5 + 0.5)
    sheen = (0.19 + 0.58 * shine) * groove**3 + 0.068
    rim = bell(u + 0.62, 0.097) + 0.46 * bell(u - 4.55, 0.062)
    metal = brass * sheen[..., None] + rim[..., None] * [0.4, 0.28, 0.88]
    values += metal * ((abs(u - 2) < 2.73) & (lights.depth.reshape(192, 256) == -200))[..., None]
    values += bell(r - 0.852, 0.017)[..., None] * [0.21, 0.14, 0.49]
    pulse = bell(t - 0.49, 0.047) + bell(t - 0.95, 0.046)
    power = 1 - smooth(min(expansion, 1 - expansion) / 0.21)
    number = "41.6%" if expansion < 0.5 else "67.2%"
    write(values, number, 0, 1, 64, 16, [1.08, 0.99, 0.86], power)
    size = round(11 + 12 * (1 - power))
    write(values, "≥", 0, round(-13.8 * power), size, size - 1, [1.2, 0.87, 0.19])
    begin = smooth((t - 0.24) / 0.04) * smooth((0.54 - t) / 0.04)
    end = min(83, 52 + round(32 * expansion))
    values += star(x[end], y[end], 4) * begin
    values += star(0, 14, 1.3 + 0.9 * pulse) * power
    return glow(values, 0.35)


# Euler–Maclaurin summation in the small window used here, through B_16.
def zeta(s):
    n = 64
    value = sum(np.exp(-np.log(k) * s) for k in range(1, n))
    last = np.exp(-np.log(n) * s)
    value += last * (n / (s - 1) + 0.5)
    u = s * last / n
    coefficients = [
        1 / 12,
        -1 / 720,
        1 / 30240,
        -1 / 1209600,
        1 / 47900160,
        -691 / 1307674368000,
        1 / 74724249600,
        -3617 / 10670622842880000,
    ]
    for j, b in enumerate(coefficients):
        value += b * u
        u *= (s + 2 * j + 1) * (s + 2 * j + 2) / n**2
    return value


ZEROS = np.array(
    (
        14.134725141735,
        21.022039638772,
        25.010857580146,
        30.42487612586,
        32.935061587739,
        37.586178158826,
        40.918719012147,
        43.327073280915,
        48.005150881167,
        49.773832477672,
    )
)


@lru_cache(None)
def phase_map():
    # Reserve rows above and below the viewport for a smooth vertical pan.
    y = np.arange(-143.5, 144) / 2
    s = 0.5 + XX[0][None, :].astype(float) / 96 + 1j * (ZEROS[0] - y[:, None] / 96)
    z = zeta(s)
    return np.angle(z).astype(np.float32), np.log(abs(z)).astype(np.float32)


def strip(t):
    a = tau * t
    offset = round(35 * sin(a)) / 2
    window = slice(48 - round(2 * offset), 240 - round(2 * offset))
    phase, logr = [image[window] for image in phase_map()]
    # A cyclic phase palette. Contours of log modulus run towards the zero.
    palette = np.array(
        [
            [1, 0.33, 0.045],
            [1.0, 0.02, 0.28],
            [0.62, 0.045, 1.0],
            [0.075, 0.22, 1],
            [0, 0.82, 1],
            [0.045, 1, 0.51],
            [1, 0.78, 0.02],
            [1, 0.33, 0.045],
        ]
    )
    hue = (phase * 7 / tau) % 7
    j = np.minimum(hue.astype(int), 6)
    tint = mix(palette[j], palette[j + 1], hue - j)
    ripples = np.sin((pi / np.log(2)) * logr + 2 * a)
    petals = np.cos(8 * phase + 5 * logr + 3 * a)
    peak = 0.5 + 0.5 * petals
    light = 0.13 + 0.13 * (ripples + 1) + 0.68 * peak**2
    values = tint * light[..., None]
    values += (bell(ripples, 0.14) * 0.42)[..., None] * (0.38 + tint)
    values += (peak**12 * 0.19)[..., None] * [0.79, 0.91, 1.0]
    values *= smooth((logr + 4.15) / 1.9)[..., None]
    # Only the masks move. The zero stays on Re(s) = 1/2.
    close = smooth((t - 0.06) / 0.34) * smooth((0.94 - t) / 0.18)
    edge = 58 - 22 * close
    d = abs(XX)
    values *= (1 - 0.94 * smooth((d - edge) / 1.6))[..., None]
    values *= (1 - 0.83 * bell(d - edge, 3))[..., None]
    values += bell(d - edge, 0.98)[..., None] * [1.8, 0.29, 0.63]
    values += (bell(d - 36, 0.68) * smooth(np.cos(YY * 0.83)) * (1 - close))[..., None] * [
        1.1,
        0.97,
        0.8,
    ]
    values += (bell(d - 48, 0.65) * 0.5)[..., None] * CYAN
    values += (bell(XX, 0.52) * 0.7)[..., None] * [1, 0.89, 0.42]
    values += star(0, offset, 3.6)
    for x, value in [(-36, "1/8"), (36, "7/8")]:
        dim = smooth((16 - abs(XX - x)) / 2) * smooth((10 - abs(YY - 34)) / 2)
        values *= 1 - 0.99 * dim[..., None]
        write(values, value, x, 34, 24, 12, [1.18, 1.08, 0.92], 0.6 + 0.4 * close)
    return glow(values, 0.42)


@lru_cache(None)
def values_on_line():
    g = np.sort(np.r_[np.arange(9, 53, 0.005), ZEROS])
    return g, zeta(0.5 + 1j * g)


def critical(t):
    # Plot the complex pair ζ(1/2 ± iγ) over |γ|. Their common
    # zero axis is punctured at precisely the known zero ordinates.
    a = tau * t
    g, values = values_on_line()
    center = 31.8 - 14 * cos(a)
    yaw = 0.26 * sin(a * 2 + 0.5)
    y = 10.4 * (center - g)
    window = abs(y) < 54
    scene = Sculpture()
    v = np.linspace(-50, 50, 230)
    scene.tube((0, v, 0), 1.1, GOLD, 0.35)
    # A ruled membrane joins the conjugate values, leaving a separate
    # illuminated edge on each side.
    n = np.linspace(-0.86, 0.86, 11)[:, None]
    q = values[window]
    rx = 23 * (n * q.imag * cos(yaw) - q.real * sin(yaw))
    rz = 23 * (n * q.imag * sin(yaw) + q.real * cos(yaw))
    mesh = mix(LILAC, CYAN, 0.5 + n / 2)
    scene.tube((rx, y[window], rz), 0.36, mesh * 0.46, 0)
    for sign in [-1, 1]:
        q = values[window]
        x = sign * q.imag
        z = q.real
        u = 23 * (x * cos(yaw) - z * sin(yaw))
        depth = 23 * (x * sin(yaw) + z * cos(yaw))
        pigment = mix(
            BLUE if sign == 1 else PINK, MINT if sign == 1 else GOLD, smooth(abs(q) / 2.4)
        )
        scene.tube((u, y[window], depth), 2.4, pigment, 0.06)
    circle = np.linspace(0, tau, 220)
    for h in ZEROS:
        pos = 10.4 * (center - h)
        if abs(pos) < 60:
            active = bell(pos, 22)
            r = 8 + 12 * active
            scene.tube(
                (r * np.cos(circle), pos + 0.16 * r * np.sin(circle), r * np.sin(circle)),
                0.74 + 0.35 * active,
                GOLD,
                active * 0.27,
            )
    values = scene.pixels()
    for h in ZEROS:
        pos = 10.4 * (center - h)
        if abs(pos) < 60:
            values += star(0, pos, 3.4 + 1.5 * bell(pos, 9))
    return glow(values)


def operator(t):
    # Lemma 3.2 in the g_ij basis. d=2, D=5. The perturbation bridges
    # consecutive chains without closing a cycle, hence S^10=0.
    a = t * tau
    links = smooth((t - 0.08) / 0.16) * smooth((1 - t) / 0.11)
    q = 10 * (t - 0.19) / 0.61
    dying = smooth((q - 9.2) / 0.65) * smooth((1 - t) / 0.12)
    scene = Sculpture()
    columns = np.arange(5)
    swings = 0.36 * np.cos(2 * a + columns * 0.81)
    shift = np.sin(a + columns * 1.23) * 7 + dying * 8
    bank = 0.16 * sin(a + 0.55)
    upper = np.array([23.3 * (columns - 2) - 3.0, shift + 22 * np.cos(swings), 22 * np.sin(swings)])
    lower = np.array(
        [23.3 * (columns - 2) + 3.0, shift - 22 * np.cos(swings), -22 * np.sin(swings)]
    )
    nodes = np.stack((upper, lower), axis=2).reshape(3, 10)
    lit = bell((q - np.arange(10)), 0.40)
    colours = np.repeat([BLUE, CYAN, MINT, LILAC, PINK], 2, axis=0)
    silver = np.array([0.47, 0.39, 0.68])
    # Current runs down each pair. The diagonal gold traces multiply by ε.
    u = np.linspace(0, 1, 130)
    origins = nodes[:, :-1, None]
    inward = nodes[:, 1:, None] - origins
    core = origins + inward * u
    core[2, 1::2] += 12 * np.sin(pi * u)
    regular = view(*core[:, ::2], bank=bank)
    eps = view(*core[:, 1::2], bank=bank)
    index = np.arange(9)[:, None]
    front = bell((q - index - u), 0.19)
    scene.tube(regular, 1.9 + front[::2], colours[::2, None, :], 0.75 * front[::2])
    # Individual glass jackets recede as the weak couplings switch on.
    for side in [-1, 1]:
        wire = core[:, ::2].copy()
        turn = side * pi * 0.5 + 3 * pi * u + 2 * a
        size = smooth(np.minimum(u, 1 - u) / 0.17) * 6.5
        wire[0] += size * np.cos(turn)
        wire[2] += size * np.sin(turn)
        tint = (
            colours[::2, None, :] * (0.75 + 0.22 * np.cos(turn[:, None] + 0.5)) * (1 - 0.5 * links)
        )
        scene.tube(view(*wire, bank=bank), 0.74, tint)
    if links > 0:
        reveal = 0.1 + 0.9 * smooth((1.15 * links - u) * 7)
        bridges = GOLD * (links * reveal)[:, None]
        scene.tube(eps, 0.95 + 1.1 * front[1::2], bridges, 0.53 * front[1::2])
    # Brushed-metal rings separating each pair from its neighbours.
    ring = np.linspace(0, tau, 110)
    rim = nodes[:, :, None].copy()
    rim[1, :, 0] -= np.tile([7, -7], 5)
    rx, ry, rz = rim
    position = view(
        rx + 7.8 * np.cos(ring), ry + 1.9 * np.sin(ring), rz + 7.8 * np.sin(ring), bank=bank
    )
    scene.tube(position, 0.97, silver, 0.28 * lit[:, None])
    location = view(*nodes, bank=bank)
    scene.tube(location, 6.7 + 1.9 * lit, mix(colours, GOLD, lit), 0.24 * lit)
    values = scene.pixels()
    if 0 <= q < 10:
        k = min(8, int(q))
        pos = core[:, k, round(min(1, q - k) * 129)]
        x, y, _ = view(*pos, bank=bank)
        values += star(x, y, 4.4) * smooth((10 - q) / 0.45)
    if dying > 0:
        values *= 1 - (smooth((YY - 25) / 3) * smooth((36 - abs(XX)) / 4) * dying)[..., None]
        write(values, "S", -22, 36, 14, 15, CYAN, dying)
        write(values, "10", -9, 31, 12, 8, CYAN, dying)
        write(values, "=0", 15, 36, 27, 15, GOLD, dying)
    return glow(values, 0.54)


def draw(key, t):
    image = {
        "forced": forced,
        "unforced": unforced,
        "bound": bound,
        "strip": strip,
        "critical": critical,
        "operator": operator,
    }[key](t)
    return image.resize((128, 96), Image.Resampling.LANCZOS)
