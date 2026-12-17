# Analysis cutaways

Each loop lasts 6.4 seconds. Frame numbers start at zero. The suggested lines below are performance cues.

<!-- bound -->
## Riemann I · The iris

**Give the gold lamps time to come on.** “You could give me a density of 100 percent and one lousy exception could still ruin my afternoon.”

At frame 12 the iris has 52 cyan lamps lit out of 125. At frame 97 there are 32 more, making 84. Those fractions give exactly the rounded lower bounds [reported in August](https://www.anthropic.com/research/riemann-zeta), 41.6% and 67.2%. The lamps are units of percentage, each worth 0.8 points. An unlit lamp makes no claim that a zero lies off the line. The in-between frames animate the change between the two bounds.

<!-- forced -->
## Riemann II · The gates

**Stop at frame 83.** “October. Forget how many. How far from the line could even one of these things get?”

The [October result](https://github.com/openai/math/blob/main/lean/docs/003.md) excludes zeros to the right of 7/8. The [symmetry of the nontrivial zeros](https://dlmf.nist.gov/25.10#i) gives the other wall at 1/8. The screen maps one unit of real part to 96 LEDs. The two walls sit 36 pixels on either side of the central line.

The colours encode the argument of ζ in a moving window around [the first positive zero](https://mpmath.org/doc/current/functions/zeta.html#mpmath.zetazero). The star stays at real part 1/2 throughout the pan. The ripples animate the logarithm of the modulus. The spiral highlights mix it with the phase.

<!-- strip -->
## Riemann III · The golden axis

**Freeze at frame 27.** “November. Every single one. I had a whole ending planned around this still being open.”

The two ribbons trace ζ(1/2 + it) and ζ(1/2 − it). Height gives positive t. The other coordinates are the imaginary and real parts of the two values. The gold axis is the origin in each complex output plane. Both ribbons hit it at t ≈ 25.010858 near the centre of frame 27. A gold star distinguishes a zero from an overlap in projection.

The renderer evaluates ζ by [Euler–Maclaurin summation](https://dlmf.nist.gov/25.2#iii), placing stars at the first ten positive zero heights. Substitution at all ten gives |ζ| below 10⁻¹¹. This finite sample illustrates the theorem. The [Lean FRO and Mathlib statement](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) covers the verification of the full result.

<!-- unforced -->
## Forced flow · Contraction

**Compare frames 0 and 106.** “A smooth external force. Say that with me. Smooth. The speed blows up and the energy stays finite.”

The [September release](https://openai.com/index/navier-stokes-solution/) describes a proposed forced breakdown from rest. This model of concentration starts after motion has begun. Follow the tracer inward and then up or down. The bright core contracts more sharply across the axis than along it. The fixed outer ring gives a reference. The last part of the loop resets the illustration.

The streamlines use dr/dq = −r, dz/dq = 2z and constant angular speed at each snapshot. The inward radial contribution to the divergence is −2 and the axial contribution is +2. This is a schematic incompressible field inspired by [figure 1 and §2.1](https://cdn.openai.com/pdf/32d9f210-8b73-45e0-91bc-82a30aef8a9a/navier-stokes.pdf#page=4). The changes of aspect ratio and tracer speed are exaggerated for visibility. The shot does not simulate the singular solution.

<!-- critical -->
## Unforced flow · Nineteen arms

**Freeze at frame 80 and count the tips.** “Remember the force? They say they can do it without one.”

The two sheets model the separated, counter-rotating patterns of the approximate profile in [figures 1–3 and Appendix C of Alpöge and Buckmaster](https://github.com/tristanbuckmaster/navier-stokes/blob/main/paper/finite-time-blow-up-navier-stokes.pdf). Each sheet has 19 arms. In one model period the layers turn by ±2π/19. Half a period is equivalent to a common turn of π/19 because the arms repeat. The shape is schematic and the camera changes elevation. The shot uses no numerical certificate data. The [authors’ repository](https://github.com/tristanbuckmaster/navier-stokes/blob/main/README.md) places the numerical certificate and the interval check outside its Lean package. Describe the unforced result as a claim.

<!-- operator -->
## Invariant subspaces · The bridge

**Follow the pulse from frame 31 to 133.** “Five little chains. Add four tiny bridges.”

This is a ten-dimensional example of the step in [Lemma 3.2 of the operator paper](https://github.com/anthropics/formal-math/blob/main/isp-hilbert-spaces/paper.tex). Take d = 2, D = 5. The multipliers (−1, 0, 0, 0, 1) give 1 − z² ≡ 1 modulo z². In the paper’s basis, the upper node g₀ⱼ maps to the lower node g₁ⱼ. A gold bridge maps g₁ⱼ to εg₀,ⱼ₊₁ for j = 0, 1, 2, 3. The last lower node maps to zero. Brightness tracks the location of the orbit, independently of the factors ε. Thus S⁹g₀₀ = ε⁴g₁₄ and S¹⁰ = 0.

To check this example numerically, take the two-dimensional shift t sending e₀ to e₁/2 and e₁ to zero, with τ = 1/4 and ε = 1/128. Using the paper’s definitions of x, y and R gives ‖εR‖ = 5/256 and S² = εy. The ten displayed basis vectors are generally nonorthogonal.

This finite block still has proper invariant subspaces. The [December result](https://github.com/anthropics/formal-math/blob/main/isp-hilbert-spaces/README.md) concerns an operator on complex ℓ² obtained in the limit of a carefully chosen tower. Its only closed invariant subspaces are zero and the entire space.
