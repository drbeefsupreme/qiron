# Arithmetic cutaways

Each loop runs 6.4 seconds at 25 frames per second. The first frame is zero.

<!-- factorial -->
## Erdős #728 · Binary carries

**Count the arcs at frame 135.** “I can follow this part. Double fifteen in binary. Now count the carries.”

Both rows start at 1111₂. Each gold arc carries a one into the next column. The result is 11110₂, or 30. By Kummer’s theorem those four carries tell you that 2⁴ divides the central binomial coefficient C(30, 15) and 2⁵ does not. Indeed C(30, 15) = 16 × 9,694,845.

This gives a small instance of the [binomial divisibility in Sothanaphan’s account](https://arxiv.org/abs/2601.07421). Set m = 15 and k = 1. Then C(m + k, k) = 16. The corresponding factorial statement is 16! × 15! dividing 30! × 1!. The argument for infinitely many examples has to control many primes together.

<!-- mordell -->
## Faltings’ last point · Four lights

**Wait for the question mark at frame 134.** “Faltings says there are finitely many. Great. I’ve found four. How long am I supposed to keep looking for number five?”

The two handles model the complex surface of the [Bolza curve](https://perso.math.u-pem.fr/sabourau.stephane/articles/cat0-06.pdf), the smooth completion of y² = x⁵ − x. A half-turn about the long axis fixes six points, corresponding topologically to the branch points over 0, ±1, ±i and infinity. Four light up for the rational points. The positions are schematic. The [finiteness theorem](https://abelprize.no/citation/citation-abel-prize-committee-gerd-faltings) applies to smooth projective curves of genus at least two over ℚ, but finiteness alone gives no search limit.

<!-- primitive -->
## Erdős #1196 · The divisors of 30

**Stop on frames 40, 93 and 146.** “Pick six, ten and fifteen. Try hitting two of them on one trip up.”

The vertices are all eight divisors of 30. Each upward edge multiplies by one prime. Every path from 1 to 30 crosses exactly one of the gold vertices. No one of those three divides another. The animated routes illustrate this chain property. The [general result](https://arxiv.org/abs/2605.00301) bounds the sum of 1/(n log n) over a primitive set with large minimum. [Tao explains](https://terrytao.wordpress.com/2026/05/03/primitive-sets-and-von-mangoldt-chains-erdos-problem-1196-and-beyond/) why the optimal total approaches one. The flashing paths are selected examples, with no probability weights encoded.

<!-- effective -->
## Effective Mordell · The lock

**Let the lock close at frame 131.** “Give me a bound on the numerators and denominators and I can finally clock out. In principle.”

The scan brings back March’s surface. For a reduced rational a/b, its logarithmic height is log max(|a|, |b|). The [December statement on plane models](https://github.com/AndrewVSutherland/alpoge-anon-claude/blob/main/statements/EffectiveMordell.lean) gives explicit bounds on the heights of affine coordinates. An upper bound gives a finite search even when the numbers make that search impractical. The moving light is a metaphor for the search.

For this particular curve you can check all four lights by hand. Write x = a/b in lowest terms with b positive. Then (b³y)² = ab(a⁴ − b⁴). The right side is integral, so it is an integer square. Its two factors are coprime. If a ≠ 0 and |a| ≠ b, then |a⁴ − b⁴| would be a nonzero square, impossible by [Fermat’s descent](https://www.math.mcgill.ca/darmon/courses/history/katz.pdf#page=515). That leaves (0, 0), (1, 0) and (−1, 0), plus the point at infinity.

<!-- abc -->
## abc · Eight plus one

**Freeze at frame 87, then at 128.** “Eight plus one is nine. Count the different primes involved. Two and three. That’s it.”

The eight blue tiles form a cube. A ninth tile completes a three-by-three square. The triple (8, 1, 9) is coprime. Its product is 72 = 2³ × 3². Taking the radical keeps each prime just once, giving 2 × 3 = 6. This is the quantity that enters the [rational abc inequality](https://github.com/AndrewVSutherland/alpoge-anon-claude/blob/main/statements/AbcInequalityRationals.lean). Here 9 is already larger than 6. The full inequality also has an exponent and a constant.

<!-- sum -->
## The last inference · Slice at zero

**Compare frames 112 and 134.** “Set Y to zero. There’s the original polynomial.”

The [reported algebraic independence of e and π](https://math.mit.edu/~drew/schanuel/index.html) rules out every nonzero rational polynomial relation between the pair. If p(e + π) were zero for a nonzero polynomial p over ℚ, then p(X + Y) would vanish at (e, π). It is nonzero as a polynomial because p(X + 0) = p(X). That proves transcendence of the sum from the stated input.

The renderer illustrates this substitution with the specific polynomial p(s) = 64u⁷ − 112u⁵ + 56u³ − 7u, where u = 2s/7 − 1. The star initially marks (e, π, p(e + π)) on the surface z = p(X + Y). The gold trace sweeps from Y = π to Y = 0. As the rest of the surface recedes, the final curve is p(X) with the vertical scale enlarged. The proof works for every nonzero p.
