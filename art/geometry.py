"""Seven 128×96 studies. Coordinates are in panel pixels with positive z toward camera."""

from functools import lru_cache
from itertools import permutations, product
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

KINDS = ("appendix", "collision", "medals", "packing", "atlas", "sign", "sphere")
AA = 2
W, H = 128 * AA, 96 * AA
X, Y = np.meshgrid(*[(np.arange(n, dtype="f") + 0.5 - n / 2) / AA for n in (W, H)])
GOLD = np.array([1, 0.55, 0.055])
PINK = np.array([1, 0.055, 0.28])
LAGOON = np.array([0.015, 0.84, 0.94])
VIOLET = np.array([0.46, 0.16, 1])
LEMON = np.array([1, 0.92, 0.29])


def turn(x, y, a):
    return x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def finish(rgb):
    rgb = np.clip(rgb, 0, 1).reshape(96, AA, 128, AA, 3).mean(axis=(1, 3))
    return Image.fromarray(np.rint(255 * rgb).astype("uint8"))


def band(x, width):
    return np.exp(-((x / width) ** 2))


class Glass:
    """Swept spheres with per-sample depth and an illuminated ceramic glaze."""

    def __init__(self):
        self.rgb = np.zeros((H, W, 3), np.float32)
        self.z = np.full((H, W), -1000, np.float32)

    def tube(self, curve, r, colour, power=0):
        pts = np.broadcast_arrays(*curve)
        x, y, z = [np.atleast_1d(p).astype("f") for p in pts]
        n = int(np.ceil(AA * r))
        dy, dx = np.mgrid[-n : n + 1, -n : n + 1].reshape(2, -1, 1)
        ix = dx + np.floor(W / 2 + x * AA).astype(int)
        iy = dy + np.floor(H / 2 + y * AA).astype(int)
        nx = ((ix + 0.5 - W / 2) / AA - x) / r
        ny = ((iy + 0.5 - H / 2) / AA - y) / r
        d = 1 - nx * nx - ny * ny
        k, j = np.where((ix >= 0) & (ix < W) & (iy >= 0) & (iy < H) & (d > 0))
        ix, iy = ix[k, j], iy[k, j]
        nz = np.sqrt(d[k, j])
        height = (z[j] + r * nz).astype("f")
        np.maximum.at(self.z, (iy, ix), height)
        front = height == self.z[iy, ix]
        j, k, iy, ix, nz = j[front], k[front], iy[front], ix[front], nz[front]
        nx, ny = nx[k, j], ny[k, j]
        if np.ndim(colour) > 1:
            colour = colour[j]
        if np.ndim(power):
            power = power[j]
        key = np.clip(0.83 * nz - 0.48 * ny - 0.28 * nx, 0, 1)
        flash = 0.87 * band(1 - key, 0.046) + 0.33 * band(
            0.95 * nz + 0.29 * nx + 0.11 * ny - 1, 0.032
        )
        bottom = band(ny - 0.66, 0.22)
        base = (0.19 + 0.75 * key + 0.44 * bottom + power * 0.83)[:, None] * colour
        base += (flash + power * 0.44)[:, None] * [1, 0.97, 0.92]
        base += (1 - nz[:, None]) ** 2 * [0.4, 0.27, 0.88]
        self.rgb[iy, ix] = base

    def spark(self, pt, colour=GOLD, size=5):
        x, y, z = pt
        box = np.s_[
            max(0, round((y + 48 - 2 * size) * AA)) : max(0, round((y + 48 + 2 * size) * AA)),
            max(0, round((x + 64 - 2 * size) * AA)) : max(0, round((x + 64 + 2 * size) * AA)),
        ]
        dx, dy = X[box] - x, Y[box] - y
        glow = np.exp(-(dx**2 + dy**2) / size**2)
        light = (1 + 1.6 * band(dx, 0.52) + 1.6 * band(dy, 0.52)) * glow * (self.z[box] <= z + 1)
        self.rgb[box] += light[:, :, None] * colour


def collision(t):
    """Two sheets of the inverse exchange on each turn around u=0."""
    a = t * tau
    roll = -0.235 + 0.092 * sin(a)
    tilt = 0.45 + 0.13 * cos(a)
    scene = Glass()

    def project(s, y, z):
        x, z = turn(96 * s - 48, z, tilt)
        x, y = turn(x, y, roll)
        return x, y, z

    def branch(s, sign):
        return project(s, sign * 26 * np.cos(tau * s), sign * 26 * np.sin(tau * s))

    # The complex x coordinate of each preimage is plotted transverse to time.
    s = np.linspace(0, 1, 560)
    for sign, colour in [(1, LAGOON), (-1, PINK), (0, GOLD)]:
        power = 0.75 * band((s - t + 0.5) % 1 - 0.5, 0.055)
        scene.tube(branch(s, sign), 4.2 if sign else 2.45, colour, power)
    orbit = np.linspace(0, tau, 480)
    for end in (0, 1):
        scene.tube(project(end, 26 * np.cos(orbit), 26 * np.sin(orbit)), 0.83, VIOLET)
    for h in (t - 1, t, t + 1):
        fade = ease(min(h + 0.05, 1.05 - h) / 0.10)
        if fade <= 0:
            continue
        scene.tube(
            project(h, 26 * np.cos(orbit), 26 * np.sin(orbit)), 1.18 * fade, LEMON, fade * 0.42
        )
        for sign, c in ((1, LAGOON), (-1, PINK), (0, GOLD)):
            x, y, z = branch(h, sign)
            scene.tube((x, y, z), 6.65 * fade, c, 0.11)
            scene.spark((x - 1.5, y - 1.5, z + 6.6), c, 4)
    return finish(scene.rgb)


# FCC nearest neighbours, with the radius chosen so all 12 touch the central sphere.
FCC = np.array(
    sorted({p for u, v in product([-1, 1], repeat=2) for p in permutations((u, v, 0))})
) / sqrt(2)
EDGES = [(i, j) for i in range(12) for j in range(i) if abs(FCC[i] @ FCC[j] - 0.5) < 1e-9]


def packing(t):
    a = t * tau
    scene = Glass()
    contact = ease((t - 0.08) / 0.31) - ease((t - 0.7) / 0.27)
    skeleton = ease((t - 0.46) / 0.15) - ease((t - 0.70) / 0.15)
    r = 10.5 + 3.9 * contact
    x, y, z = FCC.T * (2 * r + (1 - contact) * 9 + 11 * skeleton)
    x, z = turn(x, z, a)
    y, z = turn(y, z, 0.28 + 0.65 * sin(a))
    x, y = turn(x, y, 0.52)
    centers = np.array([x, y, z]).T
    scene.tube((0, 0, 0), r * (1 - 0.18 * skeleton), GOLD, 0.09 + 0.25 * skeleton)
    for i, pt in enumerate(centers):
        tint = (LAGOON, VIOLET, PINK)[int(FCC[i].sum() * 0.8) + 1]
        lit = band((i / 12 - t * 2 + 0.5) % 1 - 0.5, 0.085)
        scene.tube(pt, r * (1 - 0.81 * skeleton), tint, 0.43 * lit)
    if skeleton > 0:
        for i, j in EDGES:
            scene.tube(np.linspace(centers[i], centers[j], 72).T, 0.9 * skeleton, LEMON, 0.2)
    return finish(scene.rgb)


def sphere(t):
    """Hopf circles of the equatorial S³, stereographically projected."""
    scene = Glass()
    a = t * tau
    u = np.linspace(0, tau, 590)
    for j in range(10):
        phase = tau * j / 10
        # e^(iu) (cos b, sin b e^(i phi)) in the unit sphere in C².
        b = 0.51 + 0.26 * sin(a + phase * 2)
        scale = 18.7 / (1 - sin(b) * np.sin(u + phase))
        x = scale * cos(b) * np.cos(u)
        y = scale * cos(b) * np.sin(u)
        z = scale * sin(b) * np.cos(u + phase)
        y, z = turn(y, z, 0.72 + 0.43 * cos(a))
        x, y = turn(x, y, a - 0.41)
        val = 0.5 + 0.5 * np.cos(phase + a + np.array([0, -2, 2]))
        power = 0.74 * band(np.sin((u + phase - a) / 2), 0.25)
        scene.tube((x, y, z), 2.16, 0.03 + val**1.7, power)
    return finish(scene.rgb)


def atlas(t):
    """Fold a Poincaré disc into Engel's (3,4,∞) triangle in the upper half-plane."""
    a = t * tau
    image = Glass()
    r = np.hypot(X, Y)
    use = r < 45
    z = (X[use] + 1j * Y[use]) / 45
    z = (z - 0.35 * np.exp(1j * a)) / (1 - 0.35 * np.exp(-1j * a) * z)
    z *= np.exp(1j * (0.74 + a))
    z = 0.54 + 1j * 1.16 * (1 + z) / (1 - z)
    rad = 1 / (0.5 + sqrt(0.5))
    xc = 0.5 * rad
    parity = np.zeros(z.size, bool)
    idx = np.arange(z.size)
    for _ in range(50):
        # Parallel sides x=0 and x=1, then inversion in an orthogonal circle.
        q = z[idx]
        x = q.real % 2
        parity[idx] ^= x > 1
        q.real = 1 - abs(x - 1)
        z[idx] = q
        idx = idx[abs(q - xc) < rad]
        if not len(idx):
            break
        z[idx] = xc + rad**2 / (z[idx] - xc).conj()
        parity[idx] = ~parity[idx]
    wall = (abs(z - xc) ** 2 - rad**2) / (2 * rad * z.imag)
    side = np.minimum(z.real, 1 - z.real) / z.imag
    seam = np.minimum(side, wall)
    tint = np.where(parity[:, None], [0.035, 0.79, 0.97], [0.5, 0.078, 1])
    d1 = abs(z - 1j * rad * sin(pi / 3)) ** 2 / (2 * z.imag * rad * sin(pi / 3))
    d2 = abs(z - 1 - 1j * rad * sin(pi / 4)) ** 2 / (2 * z.imag * rad * sin(pi / 4))
    glow = band(np.sin(3 * np.log(z.imag) + 2 * a), 0.25)
    body = (0.15 + 0.46 * ease(seam / 0.135) + 0.24 * glow)[:, None] * tint
    body += np.exp(-16 * d1)[:, None] * PINK + 0.63 * np.exp(-16 * d2)[:, None] * LAGOON
    body *= ease(seam / 0.043)[:, None]
    body += band(wall, 0.024)[:, None] * GOLD
    body += band(side, 0.014)[:, None] * [0.37, 0.39, 0.7]
    body += band(np.minimum(d1, d2), 0.007)[:, None] * [1.6, 1.28, 0.53]
    image.rgb[use] = body * ease((45 - r[use]) / 4)[:, None]
    image.rgb += band(r - 45, 1.05)[:, :, None] * [0.86, 0.51, 0.12]
    return finish(image.rgb)


# A fixed normal sample, shared between all three Gaussian vectors.
SAMPLE = np.random.default_rng(260510908).normal(size=(2, 6200))


def appendix(t):
    a = t * tau
    b = pi / 2 + pi / 6 * (ease((t - 0.12) / 0.37) - ease((t - 0.7) / 0.26))
    c, s = cos(b), sin(b)
    k = 1 + 2 * c
    roll = 0.31 * sin(a + 0.23)
    x, y = turn(SAMPLE[0], SAMPLE[1], a + roll)
    im = Glass()
    L = 64
    # Head to tail, start at the left end of the gold resultant.
    chain = L * (np.array([[0, 0], [c, -s], [1 + c, -s], [k, 0]]) - [k / 2, -s / 2])
    xx, yy = turn(*chain.T, roll)
    path = np.array([xx, yy, np.zeros(4)]).T
    # Density of the resultant kG, displayed around the initial point.
    x = np.rint((xx[0] + 64 + 21 * k * x) * AA).astype(int)
    y = np.rint((yy[0] + 48 + 21 * k * y) * AA).astype(int)
    keep = (x >= 0) & (y >= 0) & (x < W) & (y < H)
    n = np.bincount((y * W + x)[keep], minlength=W * H).reshape(H, W)
    nebula = Image.fromarray(np.clip(38 * n, 0, 255).astype("uint8")).filter(
        ImageFilter.GaussianBlur(2 * AA)
    )
    im.rgb += np.asarray(nebula)[:, :, None] * [0.66, 0.16, 0.55] / 44
    im.rgb += (n**0.67)[:, :, None] * [0.55, 0.27, 0.07]
    # Three light trails advance in order around the vector polygon.
    for i, colour in enumerate([LAGOON, VIOLET, PINK, GOLD]):
        start, end = (path[i], path[i + 1]) if i < 3 else (path[0], path[3])
        u = np.linspace(0, 1, 210)
        v = (u + i) / 3 if i < 3 else u
        curve = start[:, None] + (end - start)[:, None] * u
        glow = band((v - 2 * t + 0.5) % 1 - 0.5, 0.047)
        im.tube(curve, 2.9 if i < 3 else 2.1, colour, 0.5 * glow)
        if k > 0.27 or i < 3:
            direction = (end - start) / np.linalg.norm(end - start)
            normal = np.array([direction[1], -direction[0], 0])
            p = start + 0.65 * (end - start)
            for sign in (-1, 1):
                im.tube(
                    np.linspace(p, p - 10 * direction + sign * 8 * normal, 44).T, 1.7, colour, 0.19
                )
        im.tube(end, 5.5, colour if i < 2 else GOLD, 0.13)
    im.tube(path[0], 5.5, GOLD, 0.12)
    im.spark((*path[3, :2], 6), GOLD, 4 + 7 * (1 - k) ** 7)
    return finish(im.rgb)


def emblem(i, a):
    # Draw four miniatures at high resolution before striking them into the die.
    n = 150
    image = Image.new("L", (n, n))
    pen = ImageDraw.Draw(image)

    def dot(x, y, r, fill):
        x += 75
        y += 75
        pen.ellipse((x - r, y - r, x + r, y + r), fill)

    u = np.linspace(0, tau, 200)
    if i == 0:
        q = abs((a / tau * 2) % 1 - 0.5) * 46
        for sign in (-1, 1):
            dot(sign * (20 + q), 0, 19, 255)
            dot(sign * (20 + q) - 5, -5, 6, 70)
        for j in (-1, 1):
            for k in (-1, 1):
                dot(j * 21, k * 41, 14, 255)
    if i == 1:
        p = 40 + 20 * np.cos(3 * u)
        x = 75 + p * np.sin(2 * u)
        y = 75 - p * np.cos(2 * u) + 6
        # Depth order the crossing segments of a trefoil.
        for j in np.argsort(np.sin(3 * u[:-1])):
            piece = [(x[j], y[j]), (x[j + 1], y[j + 1])]
            pen.line(piece, 0, width=26)
            pen.line(piece, 255, width=15)
    if i == 2:
        # Ford circles tangent at p/q, radius 1/(2 q²).
        for p, q in [(0, 1), (1, 1), (1, 2)]:
            x = 66 * (p / q - 0.5)
            r = 33 / q**2
            dot(x, 42 - r, r, 255)
            if q == 1:
                dot(x, 42 - r, r - 10, 0)
        pen.line((20, 117, 130, 117), 255, 5)
    if i == 3:
        for j in range(8):
            b = 2 * a - j * 0.27
            x, y = 57 * cos(b), 57 * sin(b)
            pen.line((75 + x, 75 + y, 75 - x, 75 - y), 115 + 20 * (7 - j), 8)
        dot(0, 0, 9, 255)
    return np.array(image.filter(ImageFilter.GaussianBlur(1.5))) / 255


def medals(t):
    rgb = np.zeros((H, W, 3), np.float32)
    a = t * tau
    for i in range(4):
        x = X - (-28 if i % 2 == 0 else 28)
        y = Y - (-23.5 if i < 2 else 23.5)
        q = (t - i / 4) % 1
        # One revolution per medal, staggered. The reverse picks up a different glint.
        b = 0.18 * sin(a + i) + tau * ease((q - 0.055) / 0.28)
        dx = x / max(0.06, abs(cos(b)))
        dy = y
        r = np.hypot(dx, dy)
        theta = np.arctan2(dy, dx)
        face = r <= 21
        edge = np.hypot(np.maximum(0, abs(x) - 3 * abs(sin(b))) / max(0.06, abs(cos(b))), y) < 21
        rgb[edge] = (0.45 + 0.14 * np.cos(2.9 * y[edge])[:, None]) * GOLD
        u = dx[face]
        v = dy[face]
        stamp = emblem(i, a)
        ink = stamp[
            np.clip((v * 4.7 + 75).astype(int), 0, 149), np.clip((u * 4.7 + 75).astype(int), 0, 149)
        ]
        shiny = (0.5 + 0.5 * np.cos(theta[face] * 2 - 2.3 * b - a)) ** 2
        h = r[face]
        rim = (0.41 + 0.56 * shiny + 0.23 * np.sin(theta[face] * 38) * (h > 19))[:, None] * GOLD
        rim += band(h - 18, 0.81)[:, None] * [0.63, 0.75, 0.55]
        rim += band(h - 20.8, 0.44)[:, None] * [0.72, 0.52, 0.32]
        field = (0.19 + 0.18 * shiny)[:, None] * [0.48, 0.19, 0.42]
        tint = [LAGOON, PINK, LEMON, np.array([0.4, 1, 0.51])][i]
        motif = ink[:, None] * (tint + 0.19) + field
        rgb[face] = np.where((h < 16)[:, None], motif, rim)
        rgb[face] += band(u + v * 0.38 + 24 * cos(a + i * 1.61 + 2 * b), 3.45)[:, None] * [
            0.41,
            0.26,
            0.12,
        ]
    return finish(rgb)


@lru_cache(None)
def symbol(text):
    font = ImageFont.truetype(
        str(Path(__file__).resolve().parents[1] / "priv/static/archivo-black.ttf"), 148
    )
    mask = Image.new("L", (400, 300))
    ImageDraw.Draw(mask).text((0, 0), text, 255, font=font)
    return mask.crop(mask.getbbox())


def sign(t):
    a = t * tau
    change = ease((t - 0.22) / 0.11) - ease((t - 0.921) / 0.078)
    together = ease((t - 0.40) / 0.21) - ease((t - 0.86) / 0.13)
    im = Glass()
    # Two signed contributions. The second was mistakenly counted as positive.
    for s in (-1, 1):
        turn_angle = 0.27 * sin(a) + pi * together
        x, y = turn(s * 33 * (1 - together), 0, turn_angle)
        tint = PINK if s < 0 else LAGOON * (1 - change) + PINK * change
        rx = 21 * (1 - 0.49 * together)
        if s > 0:
            rx *= 0.12 + 0.88 * abs(cos(pi * change))
        dist = np.hypot((X - x) / rx, (Y - y) / rx)
        u = np.arctan2(Y - y, X - x)
        plume = band(dist - 1.13, 0.32)
        wave = np.sin(6 * u - 2 * dist - 6 * a)
        im.rgb += (plume * (0.55 + 0.34 * wave))[:, :, None] * tint
        left = np.maximum(abs(X - x) - 0.48 * rx, abs(Y - y) - 0.115 * rx)
        if s > 0 and change < 0.5:
            left = np.minimum(left, np.maximum(abs(Y - y) - 0.48 * rx, abs(X - x) - 0.115 * rx))
        ink = dist <= 1
        surface = (0.22 + 0.18 * dist**2 + 0.58 * band(dist - 0.9, 0.079))[:, :, None] * tint
        surface += (left < 0)[:, :, None] * [1.16, 1.1, 0.9]
        surface += band(dist - 0.94, 0.044)[:, :, None] * [0.62, 0.49, 0.43]
        im.rgb[ink] = surface[ink]
    # On impact, the two negative counts add. m=1 throughout.
    blast = ease((t - 0.535) / 0.09) - ease((t - 0.84) / 0.09)
    if blast > 0:
        q = np.hypot(X, Y)
        b = np.arctan2(Y, X)
        r = 45 * blast
        flame = (
            0.58
            + 0.31 * np.cos(13 * b - a * 9 + q * 0.13)
            + 0.23 * np.sin(28 * b + q * 0.2 - 5 * a)
        )
        halo = band(q - r * (0.82 + 0.06 * flame), r * 0.17) * flame + band(q - r * 0.78, r * 0.038)
        im.rgb *= 1 - blast
        im.rgb += blast * (
            halo[:, :, None] * [1.5, 0.19, 0.17]
            + band(q - r * 0.76, r * 0.042)[:, :, None] * [0.9, 0.62, 0.16]
        )
        mask = Image.new("L", (W, H))
        size = max(1, round(50 * blast * AA)), max(1, round(30 * blast * AA))
        mask.paste(
            symbol("-2").resize(size, Image.Resampling.LANCZOS),
            ((W - size[0]) // 2, (H - size[1]) // 2),
        )
        im.rgb += blast * np.asarray(mask)[:, :, None] * [1.1, 0.94, 0.59] / 255
    return finish(im.rgb)


def draw(key, t):
    renderers = {f.__name__: f for f in (appendix, collision, medals, packing, atlas, sign, sphere)}
    return renderers[key](t)
