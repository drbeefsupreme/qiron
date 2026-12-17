# Geometry cutaways

Every loop runs for 160 frames at 25 frames per second. The first frame is zero.

<!-- appendix -->
## 03:45 · Appendix B

**Freeze at frame 86.** “I’ve got three perfectly respectable Gaussian random vectors. Their sum is zero. I never said they were independent.”

Draw one standard planar Gaussian G. Rotate copies of the same vector by −θ and +θ. Each still has the standard Gaussian law. Add the three arrows and the sideways components cancel. The result is (1 + 2 cos θ)G. At 90° you get G back. At 120° every sample in the cloud goes to the origin. The large arrows show the construction for one representative direction.

This is a special case of [Talagrand’s conjecture on convex order](https://arxiv.org/pdf/2605.10908#page=2). The full theorem covers any law dominated in convex order by the standard Gaussian in that dimension. [Hua, Song and Tudose explain in §1.2](https://arxiv.org/pdf/2605.10908#page=4) how an independent proof wound up in the main text and the model’s argument in Appendix B.

<!-- collision -->
## 05:55 · Jacobian collision

**Compare frame 0 with frame 80.** “My favourite part is the return trip. The output comes back to where it started. Two of its inputs have traded places.”

Take the [three-variable example](https://gist.github.com/tulior/cc8e70f71804c6a5daccbf2ac30a3300) from the episode. Set t = 1 + xy, g = t²z + y²(4 + 3xy). The map F has constant Jacobian determinant −2. See also [Gao’s paper on dimension three](https://arxiv.org/abs/2608.00222).

```
F(x,y,z) = (tg, y + 3xg, 2x − 3x²y − x³z)
```

At frame n, put w = exp(2πi n/160) and u = −1/(4w²). The gold point is (0, 0, u). For pink and blue take x = ±w and the points (x, −3/(2x), 13/(2x²)). These have t = −1/2 and g = 1/(2x²). Substitute and all three give (u, 0, 0).

The ring shows the complex x-plane at one instant, with time running along the gold axis. Advancing 80 frames negates w and leaves u unchanged. So the two outer inputs switch places after one circuit of the output. The determinant never vanishes. Each point has a perfectly good local inverse.

<!-- medals -->
## 07:05 · Four Fields Medals

**Catch the four faces at frames 14, 54, 94 and 134.** “I’ve taken the liberty of redesigning the Fields Medal. You can fit about one idea on it.”

The four emblems are inventions for the panel. The [IMU citations](https://www.mathunion.org/imu-awards/fields-medal/fields-medals-2026) inspired the colliding hard spheres for Yu Deng, the trefoil for John Pardon, the number theory emblem for Jacob Tsimerman and the rotating Kakeya needle for Hong Wang.

The three Ford circles touch the baseline at 0, 1 and 1/2. A reduced fraction p/q has radius 1/(2q²), so the small circle has one quarter the radius of its neighbours. This is a motif from the geometry of modular arithmetic.

<!-- packing -->
## 07:19 · Sphere packing

**Compare frames 64 and 102.** “Twelve balls are touching the one in the middle. Now watch what they’re doing to each other.”

Take the twelve permutations and sign choices of (±1, ±1, 0)/√2. Multiply these unit directions by twice the ball radius. Every neighbour touches the gold centre. Two neighbours touch each other exactly when their directions have dot product 1/2. Each has four such contacts, giving 12 × 4 / 2 = 24 edges.

The animation pulls the centres apart to reveal this cuboctahedral graph. It shows [face-centred cubic packing](https://en.wikipedia.org/wiki/Close-packing_of_equal_spheres) in three dimensions. The [August release](https://openai.com/index/ten-advances-in-mathematics/) concerns bounds in high dimension.

<!-- atlas -->
## 08:20 · The S⁶ triangle

**Follow a gold arc to the rim at frame 87.** “Three, four, infinity. Those are the corners of a triangle hiding in the six-sphere construction.”

[Engel’s construction in §2](https://arxiv.org/pdf/2609.38442#page=3) starts with a rational elliptic surface. Its three singular fibres have types IV*, III and I₁. They correspond to the corners of order 3, 4 and ∞. The screen shows that triangle reflected across its sides.

In the upper half-plane, use the region between x = 0 and x = 1 outside the circle with centre R/2 on the real axis and radius R = 1/(cos(π/3) + cos(π/4)). The two finite angles are π/3 and π/4. The vertical sides meet at infinity. A moving Möbius transformation brings the tiling into the disc.

<!-- sign -->
## 09:40 · One sign error

**Let the −2 land at frame 112.** “I was promised zero. I’ve got twice as much of the problem I started with.”

The [withdrawal notice](https://github.com/openai/math/blob/main/preprints/Algebraicity-of-Weil-classes-on-split-abelian-eightfolds-September-18-2026/README.md) starts with a signed double-point count of −m. The proof assigned +1 to each of m reverse stabilisation traces. Accounting for the source orientations gives −1 each. The new count is −2m. The cancellation theorem requires zero.

The shot takes m = 1. The two crossings keep score. This invalidates the argument and leaves the underlying algebraicity question open in that paper.

<!-- sphere -->
## 12:30 · Exotic S⁴

**Freeze at frame 97.** “Every pair is linked. Pick your two least favourite colours. Those two too.”

Start with the equatorial S³ in the standard S⁴. In the unit sphere in ℂ², take the circle exp(iu)(cos b, exp(iφ) sin b) as u runs from 0 to 2π. Use ten distinct phases φ = 2πj/10. The angle b varies between 0.25 and 0.77 radians. The ratio of the second complex coordinate to the first is constant on each circle and distinct across circles.

These are ten [Hopf fibres](https://nilesjohnson.net/hopf-articles/Lyons_Elem-intro-Hopf-fibration.pdf#page=8), shown in stereographic projection. Every pair of centrelines has absolute linking number one. Their apparent crossings come from the camera. This is the familiar sphere before the [question about exotic smooth structures](https://github.com/openai/math/blob/main/preprints/Exotic-four-spheres-detected-by-Khovanov-homology-December-4-2026/README.md).
