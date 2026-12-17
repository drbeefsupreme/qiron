# Seven algebra cutaways

Frame numbers count from zero at 25 frames per second. Each loop lasts 6.4 seconds.

<!-- sofic -->
## 07:28 · Non-sofic groups

“Swap a zero for a one-zero. Leave the infinite rest of the sentence alone. I’m going to skip seven papers now.”

Freeze **frame 79 · 3.16 s**. The violet ribbon keeps the prefix `11`. The other ribbons exchange `0` and `10`. Every infinite binary string starts with exactly one of these three prefixes. Each string keeps the same tail, and repeating the move restores the original string.

This is the actual example of a permutation in Thompson’s group V in [chapter 3, §3.2 of the August paper](https://cdn.openai.com/pdf/ten-proofs-oai.pdf#page=95). The non-sofic group constructed in that paper is the [unit group of a binary Leavitt algebra](https://cdn.openai.com/pdf/ten-proofs-oai.pdf#page=82). The ribbon exchange illustrates a building block of the proof. The full argument needs the larger group.

<!-- wrong -->
## 07:35 · Period versus index

“The conjecture says the index divides four. Alexander Perry gets eight. I’ve checked the division myself.”

Freeze **frame 88 · 3.52 s**. The cubes are counters. With period 2 on a threefold, the conjecture predicts an index dividing 2². [Perry’s Theorem 1.3](https://arxiv.org/pdf/2608.03684v1#page=2) gives index 8. Four gold cubes split into a layer of four pink and a layer of four blue. [Perry describes the flawed example that got him started in §1.5](https://arxiv.org/pdf/2608.03684v1#page=4).

<!-- groups -->
## 10:25 · Simple groups

“Twenty of the sporadic groups are in the Happy Family. The other six are called the pariahs. I did not name these.”

Freeze **frame 88 · 3.52 s**. The 20 vertices of a dodecahedron open into [three generations of five, seven and eight](https://www.math.auckland.ac.nz/~hekmati/Students/BenAllen.pdf#page=45). The flashing violet jewel stands for the Monster. The 20 are subquotients of the Monster, counting the Monster itself. The other six orbit in pink. The edges of the sculpture just hold the jewels together. [Griess introduced the names](https://deepblue.lib.umich.edu/bitstream/handle/2027.42/46608/222_2005_Article_BF01389186.pdf#page=3). The shot follows the [classification project’s convention of 26 sporadics](https://axiommath.ai/research/the-enormous-theorem-formalized/).

<!-- eth -->
## 10:36 · Exponential time

“Sixteen ways to set four switches. Eight survive. Now imagine having time to count them all without trying them all.”

Freeze **frame 134 · 5.36 s**. Each vertex of the four-dimensional cube represents a truth assignment. Two neighbors differ in one bit. In this particular formula every clause forbids a separate edge. Each red flash therefore removes two vertices.

```
(x₁ ∨ x₂ ∨ x₃) ∧ (¬x₁ ∨ x₂ ∨ x₃) ∧ (x₀ ∨ x₁ ∨ ¬x₂) ∧ (¬x₀ ∨ ¬x₁ ∨ ¬x₃)
```

Read x₀ as the low bit. The surviving assignments around the green ring are 5, 13, 9, 8, 10, 14, 6, 7. Each adjacent pair, including 7 and 5, still differs in exactly one bit. This four-variable example illustrates the counting task. The [October release](https://github.com/openai/math/blob/main/history.md#october-26-2026) claims a subexponential algorithm for counting satisfying assignments at every fixed clause width. Subexponential time can still be superpolynomial.

<!-- valiant -->
## 11:44 · VP versus VNP

“Same six products. Keep the signs, you get zero. Drop them, you get six. Now please leave both V’s attached.”

Freeze **frame 125 · 5.00 s** on the last permutation, then let the totals sit. Each path selects one entry per row and column of the all-ones matrix. Cyan marks even permutations, pink marks odd ones. The [determinant and permanent formulas](https://www.theoryofcomputing.org/articles/gs010/gs010.pdf#page=10) give 1 − 1 + 1 − 1 + 1 − 1 = 0 and six positive terms giving 6 over the rationals.

This computation illustrates cancellation. The [November separation claim](https://github.com/openai/math/blob/main/preprints/VP-and-VNP-are-different-November-23-2026/README.md) concerns arithmetic circuit complexity for growing polynomial families. Its bound for the permanent excludes characteristic two, where the two signs coincide.

<!-- omega -->
## 11:52 · Matrix exponent

“Three bits. Flip one and two matrices notice. Remember that triangle. It’s about to turn up in number theory.”

Freeze **frame 54 · 2.16 s**. The cyan, pink and gold corners select entries Aᵢⱼ, Bⱼₖ and Cₖᵢ in three 2 × 2 matrices, numbered from zero. The bit triple here is 110, giving A₁₁ B₁₀ C₀₁. Each successive triple changes exactly one bit, including across the loop seam. Each change moves the lights in exactly two corners.

The eight products sum to tr(ABC), the [matrix multiplication tensor in the November paper](https://raw.githubusercontent.com/openai/math/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf#page=2). The central 9/4 is the paper’s [claimed asymptotic exponent for formal arithmetic circuits](https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/README.md). Counting these eight products alone says nothing about the optimal exponent.

<!-- tensor -->
## 13:27 · Arithmetic tensors

“Remember the triangle? This time everybody gets the same bit. Apparently we’re doing number theory now.”

Freeze **frame 107 · 4.28 s**. Here one index is shared by every site. Two sites a unit apart cost 1 per shared bit. Once the third reaches the apex of the unit equilateral triangle, follow the gold trace along one side and half the base. The cost is half the perimeter, 3/2. The colored waves outside the triangle are decorative.

This is the [opening example of the December arithmetic tensor paper, §1.1](https://raw.githubusercontent.com/openai/math/main/preprints/Arithmetic-tensor-geometry-December-11-2026/paper.pdf#page=1). It uses the [Euclidean tensor geometry](https://github.com/openai/math/blob/main/preprints/Euclidean-geometry-in-the-asymptotic-spectrum-of-tensors-November-24-2026/README.md) that also appears in the matrix multiplication work. The shot isolates the geometric price before introducing the arithmetic approximation problem.
