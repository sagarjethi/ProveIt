# Biology problems: ready-to-build theorems and open research problems

Date: 2026-11-30.
Scope: more science problems for the Learn -> Play -> Break it -> Solve flow, biology first, plus genuinely open problems where a formal proof or disproof would be a contribution.
Method: Mathlib names were checked against the Loogle JSON API (`https://loogle.lean-lang.org/json?q=<name>`) and, where stated, against Mathlib source at tag `v4.36.0` on GitHub.
Bibliographic details of papers (title, authors, journal, year, pages) were confirmed against the Crossref API (`https://api.crossref.org/works/<doi>`); the full text of the pre-2000 papers was not read, so what those papers say is taken from their titles and from later sources, and is marked UNVERIFIED where it matters.
arXiv papers cited in Part B were downloaded and their text read directly; dates are the arXiv version dates.
No Lean code here was compiled: every Lean block is UNVERIFIED, not compiled.
NCBI Bookshelf pages could not be read (the site served a browser check to automated fetches), so no NCBI page is cited.

## Summary

- Twelve Part A items are kept: ten from biology and the life sciences, one from biochemistry, one from physics.
- Ranked top 5 to build next: Chargaff's rule, Hardy-Weinberg, the 12 pentamers of a virus capsid, the Lotka-Volterra conserved quantity, and the leaf count of a phylogenetic tree.
- Three Part A items have a Mathlib headline lemma that must be banned: `BinaryTree.numLeaves_eq_numNodes_succ` (tree leaf count), `List.count_map_of_injective` (Chargaff), and `IsUltrametricDist.dist_eq_max_of_dist_ne_dist` (molecular clock) ([Loogle](https://loogle.lean-lang.org/)).
- Most biology laws reduce to very short algebra once the model is written down, so several items are "easy" in Lean and thin as team demos; their value is the explicit list of modelling assumptions, which maps one to one onto Lean hypotheses.
- Rejected: Kleiber's law (empirical fit, no theorem), the `(2n - 5)!!` tree count (statement needs a quotient type that Mathlib lacks), phyllotaxis (empirical), ploidy parity in meiosis (no non-trivial theorem found), and the molecular clock as a rate claim (empirical; its ultrametric consequence is kept).
- Six open problems are kept in Part B: the Global Attractor Conjecture, the Persistence Conjecture, the transposition diameter of the symmetric group (smallest open case `TD(18)`), the pancake number, the maximum tanglegram crossing number, and the Bu-Kauers-Zeilberger bivariate normal conjecture for RNA secondary structures.
- Open status changes fast: four candidate problems turned out to be resolved or claimed resolved, three of them in 2026 (Bandelt-Dress quartet distance, Pons-Batle tree-child count, both with AI assistance noted in the papers) ([Pachter 2026](https://arxiv.org/abs/2608.03542), [Silva et al. 2026](https://arxiv.org/abs/2609.17493)).
- The Global Attractor Conjecture has a claimed full proof on arXiv since 2015, revised on 2026-09-23 and with no journal reference; a paper dated 2026-09-21 still lists only special cases as proved, so sources disagree ([Craciun arXiv listing](https://arxiv.org/abs/1501.02860), [Wiuf 2026](https://arxiv.org/abs/2609.24553)).

## Part A - Ready to build

Conventions used below.
"Headline" means a Mathlib lemma that closes the theorem in one citation.
"Ban" lists what the no-shortcut rule should forbid (design doc section 8).
Each Lean statement is a draft with a `sorry`, UNVERIFIED, not compiled.

### A1. Chargaff's rule from base pairing

Science fact: in double-stranded DNA the amount of adenine equals thymine and guanine equals cytosine, observed by Chargaff ([Chargaff 1950, Experientia 6:201-209](https://doi.org/10.1007/BF02173653)) and explained by the specific pairing A-T and G-C in the double helix ([Watson and Crick 1953, Nature 171:737-738](https://doi.org/10.1038/171737a0)).
That the 1950 paper states the equalities in this form is UNVERIFIED (full text not read).

Plain-words claim: for every DNA strand, of any length and any sequence, the double helix made of that strand and its partner strand contains exactly as many A as T, and exactly as many G as C.

Assumptions:
- The molecule is fully double-stranded (no single-stranded overhang).
- Every base pairs with its Watson-Crick partner (no mismatches, no modified bases).
- The partner strand is the reverse complement of the first strand.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

inductive Base | A | C | G | T
  deriving DecidableEq

def Base.comp : Base → Base
  | .A => .T | .T => .A | .C => .G | .G => .C

def duplex (s : List Base) : List Base := s ++ (s.map Base.comp).reverse

theorem chargaff (s : List Base) :
    (duplex s).count .A = (duplex s).count .T ∧
    (duplex s).count .G = (duplex s).count .C := by
  sorry
```

Mathlib: `List.count_map_of_injective : List.count (f x) (List.map f l) = List.count x l` for injective `f` is the near-headline (module `Mathlib.Data.List.Count`), with `List.count_reverse` and `List.count_append` (both in `Init.Data.List.Count`) doing the rest ([Loogle](https://loogle.lean-lang.org/), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Data/List/Count.html#List.count_map_of_injective)).
Ban: `List.count_map_of_injective` and `List.count_le_count_map`; allow `List.count_append` and `List.count_reverse` by default, ban them in hard mode.

Decomposition:
1. `comp` is an involution (case split on four bases).
2. Counting lemma: `(s.map comp).count (comp b) = s.count b`, by induction on `s`.
3. Reversal and append do not change counts.
4. Assembly: `count A (duplex s) = count A s + count T s = count T (duplex s)`, by `omega`.

Difficulty: easy.

Visual: a 3D double helix that unzips; each rung is a colour-matched pair, and two tally bars (A, T) rise in lockstep as the camera travels along the strand.
Game: the player is shown only one strand of a long molecule plus the total base counts of the duplex with one number hidden, and must type the hidden number before a timer ends; counting by hand is too slow, the pairing invariant gives it at once.

### A2. Hardy-Weinberg: allele frequency is unchanged by random mating

Science fact: in a large randomly mating population the proportions of a gene's variants stay the same from one generation to the next, and genotype proportions settle after a single generation ([Hardy 1908, Science 28:49-50](https://doi.org/10.1126/science.28.706.49)).

Plain-words claim: for every starting mix of the three genotypes AA, Aa and aa, one round of random mating leaves the frequency of allele A unchanged, and a second round leaves all three genotype frequencies unchanged.

Assumptions:
- One gene with two alleles, diploid organisms, sexual reproduction.
- Mating is random with respect to this gene.
- The population is treated as infinite (frequencies, not counts; no genetic drift).
- No selection, no mutation, no migration.
- Allele frequencies are the same in both sexes; generations do not overlap.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

/-- Genotype frequencies (AA, Aa, aa) after one round of random mating. -/
noncomputable def mate (g : ℝ × ℝ × ℝ) : ℝ × ℝ × ℝ :=
  let p := g.1 + g.2.1 / 2
  let q := g.2.2 + g.2.1 / 2
  (p ^ 2, 2 * p * q, q ^ 2)

/-- Frequency of allele A. -/
noncomputable def freqA (g : ℝ × ℝ × ℝ) : ℝ := g.1 + g.2.1 / 2

theorem hardy_weinberg (g : ℝ × ℝ × ℝ) (h : g.1 + g.2.1 + g.2.2 = 1) :
    freqA (mate g) = freqA g ∧ mate (mate g) = mate g := by
  sorry
```

Mathlib: no headline lemma is expected for a domain-specific identity; this was not searched by pattern, so absence is UNVERIFIED.
Ban: nothing by name; the proof is `ring`-level algebra after unfolding, so the pack should instead require the two conclusions to be proved as separate lemmas.

Decomposition:
1. `p + q = 1` from the hypothesis.
2. `p ^ 2 + (2 * p * q) / 2 = p * (p + q) = p`.
3. The mated frequencies again sum to 1, so step 2 applies to `mate g`.
4. Assembly: `mate (mate g) = mate g` componentwise.

Difficulty: easy.

Visual: a 3D gene pool of two colours of beads; pairs are drawn at random into genotype jars, the jars are poured back, and the two-colour ratio bar never moves.
Game: Break it gives toggles for selection, migration and small population; the player must find which single toggle makes the bar drift, showing that each assumption is a hypothesis of the theorem.

### A3. Every icosahedral virus capsid has exactly 12 pentamers

Science fact: Caspar and Klug's theory of spherical viruses builds capsids from hexamers and pentamers, and every such shell has exactly 12 pentamers ([Caspar and Klug 1962, Cold Spring Harbor Symp. Quant. Biol. 27:1-24](https://doi.org/10.1101/SQB.1962.027.001.005)).
That the 1962 paper derives the count from Euler's formula is UNVERIFIED (full text not read); the derivation below is standard.

Plain-words claim: for every closed shell tiled only by five-sided and six-sided units, with exactly three units meeting at every corner, the number of five-sided units is exactly 12, whatever the number of six-sided units.

Assumptions:
- The shell is a closed surface with the topology of a sphere, so corners - edges + faces = 2 (Euler's formula, taken as a hypothesis).
- Every face is a pentagon or a hexagon; every corner touches exactly three faces; every edge is shared by exactly two faces.
- The same statement covers fullerene carbon cages.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem capsid_twelve_pentamers (V E P H : ℤ)
    (euler : V - E + (P + H) = 2)
    (three_per_corner : 3 * V = 2 * E)
    (face_sides : 5 * P + 6 * H = 2 * E) :
    P = 12 := by
  sorry
```

Mathlib: no headline; Euler's polyhedron formula itself is not in Mathlib (the community "100 theorems" page lists it as formalised in an external repository, not with a Mathlib docs link) ([100 theorems in Lean](https://leanprover-community.github.io/100.html)).
The statement above is linear integer arithmetic and `omega` should close it in one step (UNVERIFIED).
Ban: none needed by name; the honest label in the UI is "given Euler's formula", and a hard mode would derive the two counting hypotheses from a combinatorial surface, which is a large project.

Decomposition:
1. Eliminate `E`: from the two counting facts, `6 * V = 2 * (5 * P + 6 * H)`.
2. Multiply Euler by 6 and substitute.
3. Conclude `P = 12`.

Difficulty: easy as stated; hard if Euler's formula must be proved.

Visual: a 3D capsid that grows through triangulation numbers T = 1, 3, 4, 7 while the 12 pentamers stay lit in one colour and only the hexamer count changes.
Game: the player builds a shell from hexagon and pentagon tiles and tries to close it with 11 or 13 pentagons; the live V - E + F counter shows why the shell will not close.

### A4. Lotka-Volterra: a quantity that never changes along a predator-prey cycle

Science fact: the predator-prey equations of Lotka and Volterra produce sustained oscillations ([Lotka 1920, PNAS 6:410-415](https://doi.org/10.1073/pnas.6.7.410), [Volterra 1926, Nature 118:558-560](https://doi.org/10.1038/118558a0)).
The oscillations are closed loops because one combination of the two populations is conserved.

Plain-words claim: for every solution of the predator-prey equations with positive populations, the quantity `δx - γ ln x + βy - α ln y` has the same value at all times.

Assumptions:
- Prey `x` grows exponentially without predators (rate `α`); predators `y` die exponentially without prey (rate `γ`).
- Encounters follow mass action (`β x y`, `δ x y`); populations are continuous positive reals.
- No carrying capacity, no time delays, no noise.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem lotka_volterra_conserved (α β γ δ : ℝ) (x y x' y' : ℝ → ℝ)
    (hx : ∀ t, HasDerivAt x (x' t) t) (hy : ∀ t, HasDerivAt y (y' t) t)
    (xpos : ∀ t, 0 < x t) (ypos : ∀ t, 0 < y t)
    (prey : ∀ t, x' t = α * x t - β * x t * y t)
    (pred : ∀ t, y' t = δ * x t * y t - γ * y t) :
    ∀ t, HasDerivAt
      (fun s => δ * x s - γ * Real.log (x s) + β * y s - α * Real.log (y s)) 0 t := by
  sorry
```

Mathlib: no headline; the building blocks are `HasDerivAt.log` (module `Mathlib.Analysis.SpecialFunctions.Log.Deriv`) and, for the "same value at all times" form, `is_const_of_deriv_eq_zero` (module `Mathlib.Analysis.Calculus.MeanValue`) ([Loogle](https://loogle.lean-lang.org/)).
Ban: none; this is the same shape as starter problem 5 (energy).

Decomposition:
1. Derivative of `Real.log (x s)` is `x' t / x t`, using positivity.
2. Derivative of the whole expression by linearity.
3. Algebra: after substituting the two equations the expression is `(δ x - γ)(α - β y) + (β y - α)(δ x - γ) = 0` (`field_simp`, `ring`).
4. Optional: constancy from zero derivative.

Difficulty: medium.

Visual: the (prey, predator) point circles on a 3D bowl-shaped surface whose height is the conserved quantity, staying on one contour ring.
Game: the player must predict the next prey peak from one earlier point on the orbit; it can be done only by reading the contour level, and the "add carrying capacity" toggle makes the point spiral inward.

### A5. A rooted binary evolutionary tree with n species has n - 1 branch points

Science fact: phylogenetic trees are modelled as bifurcating trees with species at the leaves; the counts of such trees were worked out by Felsenstein ([Felsenstein 1978, Systematic Zoology 27, from p. 27](https://doi.org/10.2307/2412810)).
That this paper states the n - 1 fact explicitly is UNVERIFIED.

Plain-words claim: for every rooted evolutionary tree in which each branch point splits into exactly two lineages, the number of living species is exactly one more than the number of branch points.

Assumptions:
- Every speciation event splits one lineage into exactly two (no three-way splits).
- No hybridisation or horizontal transfer (the history is a tree, not a network).

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

inductive Phylo
  | species : Phylo
  | split : Phylo → Phylo → Phylo

def Phylo.leaves : Phylo → ℕ
  | .species => 1
  | .split l r => l.leaves + r.leaves

def Phylo.splits : Phylo → ℕ
  | .species => 0
  | .split l r => l.splits + r.splits + 1

theorem leaves_eq_splits_add_one (t : Phylo) : t.leaves = t.splits + 1 := by
  sorry
```

Mathlib: the headline exists as `BinaryTree.numLeaves_eq_numNodes_succ (x : BinaryTree α) : x.numLeaves = x.numNodes + 1`, confirmed at tag `v4.36.0` ([Tree/Basic.lean](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/Mathlib/Data/Tree/Basic.lean), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Data/Tree/Basic.html#BinaryTree.numLeaves_eq_numNodes_succ)).
Note that Mathlib renamed `Tree` to `BinaryTree` (deprecation dated 2026-06-07 in the source), so older references to `Tree.numLeaves_eq_numNodes_succ` no longer resolve on Loogle ([Loogle](https://loogle.lean-lang.org/)).
Ban: `BinaryTree.numLeaves_eq_numNodes_succ`; the custom `Phylo` type already prevents a direct citation.

Decomposition:
1. Base case: one species, zero splits.
2. Step: `leaves (split l r) = leaves l + leaves r`.
3. Step: combine the two induction hypotheses with `omega`.
4. Corollary for the UI: the tree has `2 * n - 2` branches.

Difficulty: easy.

Visual: a 3D tree of life growing from one lineage; each split flashes and both counters tick, always one apart.
Game: the player sees only the tips of a huge hidden tree and must say how many common ancestors it contains before the fog lifts.

### A6. Mendel's ratio for n genes: 3^n out of 4^n

Science fact: crossing two hybrids gives offspring showing the dominant trait in a 3:1 ratio for one gene and 9:3:3:1 for two, from Mendel's pea experiments (Mendel 1866, "Versuche über Pflanzen-Hybriden"; an online English text is at [MendelWeb](http://www.mendelweb.org/Mendel.html), page resolved but content not read, UNVERIFIED).

Plain-words claim: for every number n of independent genes, of the 4^n equally likely squares of the Punnett grid for a cross of two full hybrids, exactly 3^n show the dominant trait for all n genes.

Assumptions:
- Each gene has two alleles with complete dominance.
- Both parents are heterozygous for every gene.
- Each parent passes either allele with equal chance, and genes assort independently (no linkage).

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

/-- One Punnett square: for each gene, (allele from mother, allele from father); `true` is dominant. -/
abbrev Square (n : ℕ) := Fin n → Bool × Bool

theorem mendel_all_dominant (n : ℕ) :
    (Finset.univ.filter
      (fun g : Square n => ∀ i, (g i).1 = true ∨ (g i).2 = true)).card = 3 ^ n := by
  sorry
```

Mathlib: no headline for this statement, but `Fintype.card_pi`, `Finset.card_pi` and `Fintype.card_fun` (module `Mathlib.Data.Fintype.BigOperators`) reduce it to a product of n threes once the filtered set is rewritten as a pi-set ([Loogle](https://loogle.lean-lang.org/)).
For a fixed n the statement is closed by `decide`, so it must be stated for general n.
Ban: none by default; hard mode bans the three `card_pi` lemmas and forces an induction on n.

Decomposition:
1. One gene: exactly 3 of the 4 pairs contain a dominant allele (`decide`).
2. The good squares are exactly the functions into the 3-element good set.
3. Count functions into a 3-element set: `3 ^ n`.
4. Corollary: the fraction is `(3/4)^n`.

Difficulty: medium.

Visual: a Punnett square that folds up into a cube and then a hypercube slice as genes are added, with the dominant region always a 3-by-3-by-3 corner block.
Game: guess the number of all-dominant squares for 5 genes before the grid (1024 cells) finishes colouring.

### A7. SIR epidemic threshold

Science fact: in the Kermack-McKendrick epidemic model an outbreak can grow only above a threshold density of susceptible people ([Kermack and McKendrick 1927, Proc. R. Soc. A 115:700-721](https://doi.org/10.1098/rspa.1927.0118)).

Plain-words claim: for every state of the SIR model with at least one infected person, the number of infected people is increasing at that moment if and only if R0 times the susceptible fraction is greater than 1.

Assumptions:
- Closed population of fixed size N, homogeneous mixing.
- Constant transmission rate `β` and recovery rate `γ`; recovered people are immune.
- Continuous populations; `R0 = β / γ`.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem sir_threshold (β γ S I N : ℝ) (hγ : 0 < γ) (hI : 0 < I) (hN : 0 < N) :
    0 < β * S * I / N - γ * I ↔ 1 < (β / γ) * (S / N) := by
  sorry
```

Mathlib: no headline expected (not searched by pattern, UNVERIFIED).
Ban: none.

Decomposition:
1. Factor: `β * S * I / N - γ * I = γ * I * ((β / γ) * (S / N) - 1)`.
2. Sign of a product with positive factors `γ` and `I`.
3. Assembly of the iff.

Difficulty: easy.

Visual: a 3D crowd of dots where infections spread as pulses; a threshold plane cuts the susceptible bar, and the infected curve turns over exactly when the bar drops through the plane.
Game: with a limited vaccine budget the player must stop growth; the only winning move is to push the susceptible fraction below `1 / R0`, and the game shows that the number, not the placement, matters in this model.

### A8. Molecular clock: the two largest distances in every triple are equal

Science fact: Zuckerkandl and Pauling proposed that protein sequences diverge at a roughly constant rate, the molecular clock ([Zuckerkandl and Pauling 1965, in Evolving Genes and Proteins, pp. 97-166](https://doi.org/10.1016/B978-1-4832-2734-4.50017-6)).
Under an exact clock all living species are equally far from the root, which makes evolutionary distance an ultrametric (standard in phylogenetics texts; no source read for this sentence, UNVERIFIED).

Plain-words claim: for every three species measured with a distance that obeys the strong (ultrametric) triangle rule, the two largest of the three pairwise distances are exactly equal.

Assumptions:
- The clock is exact, so distance satisfies `d(a, c) <= max(d(a, b), d(b, c))`; this is the modelling step and it is false for real data with rate variation.
- Distance is symmetric.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem clock_three_point {X : Type*} (d : X → X → ℝ)
    (symm : ∀ a b, d a b = d b a)
    (ultra : ∀ a b c, d a c ≤ max (d a b) (d b c))
    (a b c : X) (h₁ : d a b ≤ d a c) (h₂ : d a b ≤ d b c) :
    d a c = d b c := by
  sorry
```

Mathlib: `IsUltrametricDist.dist_eq_max_of_dist_ne_dist (h : dist x y ≠ dist y z) : dist x z = max (dist x y) (dist y z)` is the headline form, confirmed at tag `v4.36.0` ([Ultra/Basic.lean](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/Mathlib/Topology/MetricSpace/Ultra/Basic.lean), [Loogle](https://loogle.lean-lang.org/)).
Ban: every declaration in namespace `IsUltrametricDist`; the bare function `d` already blocks direct use.

Decomposition:
1. `d a c ≤ d b c` from `ultra a b c` and `h₂`.
2. `d b c ≤ d a c` from `ultra b a c`, `symm` and `h₁`.
3. Antisymmetry.

Difficulty: easy.

Visual: a 3D tree hanging from its root with all tips on one horizontal plane; picking any three tips lights an isosceles triangle with the short side at the bottom.
Game: one distance in a table of species distances has been corrupted; the player finds it by spotting the triple that is not isosceles.

### A9. Fibonacci's rabbits

Science fact: Fibonacci's rabbit problem in Liber Abaci (1202) is the first population-growth recurrence; English translation by Sigler ([Sigler 2002, Fibonacci's Liber Abaci, Springer](https://doi.org/10.1007/978-1-4613-0079-3)).
The problem's exact wording was not read, UNVERIFIED.

Plain-words claim: for every month n, a population that starts with one newborn pair, where pairs mature after one month and each adult pair then produces one new pair every month, contains exactly the (n + 1)-th Fibonacci number of pairs.

Assumptions:
- No deaths; maturation takes exactly one month; every adult pair breeds every month.
- This is an idealised model, not real rabbit biology; the UI must say so.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

/-- (newborn pairs, adult pairs) in month n. -/
def rabbits : ℕ → ℕ × ℕ
  | 0 => (1, 0)
  | n + 1 => ((rabbits n).2, (rabbits n).1 + (rabbits n).2)

theorem rabbits_total (n : ℕ) : (rabbits n).1 + (rabbits n).2 = Nat.fib (n + 1) := by
  sorry
```

Mathlib: no headline for the model; `Nat.fib_add_two : Nat.fib (n + 2) = Nat.fib n + Nat.fib (n + 1)` (module `Mathlib.Data.Nat.Fib.Basic`) is the needed recurrence and should stay allowed ([Loogle](https://loogle.lean-lang.org/)).
Ban: none.

Decomposition:
1. Strengthen: adults in month n equal `Nat.fib n`.
2. Strengthen: total in month n equals `Nat.fib (n + 1)`.
3. Joint induction using `Nat.fib_add_two`.

Difficulty: easy.

Visual: 3D rabbit pairs on a month-by-month staircase, newborns in one colour and adults in another, with each step's total built from the two steps before it.
Game: predict month 12 after seeing only months 10 and 11.

### A10. Bacterial doubling and the geometric sum

Science fact: bacteria reproduce by binary fission, so each generation is twice the previous one (general microbiology; no primary source was fetched, UNVERIFIED).

Plain-words claim: for every number of generations n, the total number of cells that have ever existed in generations 0 to n - 1, starting from one cell, is one less than the size of generation n.

Assumptions:
- Every cell divides into exactly two each generation; no deaths; synchronous division.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

open Finset in
theorem doubling_total (n : ℕ) : (∑ i ∈ range n, 2 ^ i) + 1 = 2 ^ n := by
  sorry
```

Mathlib: Loogle returns 0 matches for the pattern `∑ i ∈ Finset.range ?n, 2 ^ i`, but the general forms `Nat.geomSum_eq : ∑ k ∈ range n, m ^ k = (m ^ n - 1) / (m - 1)` (module `Mathlib.Algebra.Ring.GeomSum`) and `geom_sum_eq` (module `Mathlib.Algebra.Field.GeomSum`) are one-step shortcuts ([Loogle](https://loogle.lean-lang.org/)).
Ban: `Nat.geomSum_eq`, `geom_sum_eq`, `Nat.geomSum_lt`.

Decomposition: step lemma by `Finset.sum_range_succ`, algebra `2 ^ n + 2 ^ n = 2 ^ (n + 1)`, induction.

Difficulty: easy (same shape as starter problem 1, so low priority).

Visual: a 3D petri dish where each generation forms a ring, and all earlier rings together always fall one cell short of the newest ring.
Game: a "which is bigger" bet between the newest generation and all earlier generations combined.

### A11. Michaelis-Menten: half the top speed exactly at S = Km (biochemistry)

Science fact: enzyme reaction rate follows `v = Vmax * S / (Km + S)` ([Johnson and Goody 2011, Biochemistry 50:8264-8269, translation of the 1913 Michaelis-Menten paper](https://doi.org/10.1021/bi201284u)).

Plain-words claim: for every enzyme obeying the Michaelis-Menten rate law, the rate is exactly half the maximum when the substrate concentration equals Km, and it stays strictly below the maximum at every concentration.

Assumptions: one substrate, steady state, substrate in large excess over enzyme, no inhibition or cooperativity, `0 < Vmax`, `0 < Km`, `0 ≤ S`.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem michaelis_menten (Vmax Km : ℝ) (hV : 0 < Vmax) (hK : 0 < Km) :
    Vmax * Km / (Km + Km) = Vmax / 2 ∧
    ∀ S : ℝ, 0 ≤ S → Vmax * S / (Km + S) < Vmax := by
  sorry
```

Mathlib: no headline expected (not searched by pattern, UNVERIFIED).
Ban: none.
Decomposition: half-rate identity (`field_simp`), positivity of `Km + S`, strict bound by `div_lt_iff₀` style reasoning (lemma name UNVERIFIED), assembly.
Difficulty: easy.

Visual: 3D enzymes as docking stations with substrate balls queueing; the output conveyor speed saturates as the queue grows.
Game: tune the substrate dial to hit exactly half speed using only the Km label on the enzyme.

### A12. Kepler's equal-areas law for any central force (physics)

Science fact: a planet sweeps out equal areas in equal times, which Newton derived for every force directed at a fixed centre (Newton, Principia, Book 1, Proposition 1; no online edition was fetched, UNVERIFIED).

Plain-words claim: for every motion in a plane whose acceleration always points along the line to a fixed centre, with any strength at all, the rate at which area is swept out never changes.

Assumptions: point mass, planar motion, the force points exactly toward or away from the origin; the strength `k t` may vary freely, so the inverse-square law is not needed.

Lean (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem kepler_area_law (x y vx vy ax ay k : ℝ → ℝ)
    (hx : ∀ t, HasDerivAt x (vx t) t) (hy : ∀ t, HasDerivAt y (vy t) t)
    (hvx : ∀ t, HasDerivAt vx (ax t) t) (hvy : ∀ t, HasDerivAt vy (ay t) t)
    (central : ∀ t, ax t = k t * x t ∧ ay t = k t * y t) :
    ∀ t, HasDerivAt (fun s => x s * vy s - y s * vx s) 0 t := by
  sorry
```

Mathlib: no headline expected (not searched by pattern, UNVERIFIED); built from `HasDerivAt.mul` and `HasDerivAt.sub` (names UNVERIFIED).
Ban: none.
Decomposition: product rule for each term, cancellation of `vx * vy`, substitution of the central-force hypothesis, `ring`.
Difficulty: easy to medium.

Visual: a 3D orbit with swept wedges of equal volume filling like pie slices at equal time ticks.
Game: place the planet at a given time on an eccentric orbit using only the area counter; the "sideways thruster" toggle breaks the law.

### Rejected candidates

- Kleiber's or allometric scaling: an empirical regression, not a theorem; nothing to prove.
- Number of unrooted binary trees on n labelled leaves is `(2n - 5)!!`: true and important ([Felsenstein 1978](https://doi.org/10.2307/2412810)), and Mathlib has `Nat.doubleFactorial` ([Loogle](https://loogle.lean-lang.org/)), but the statement needs "labelled trees up to isomorphism", for which Mathlib has no ready type; too heavy for the starter difficulty. Possible later as a hard problem.
- Number of tree shapes equals a Catalan number: already a Mathlib headline, `BinaryTree.treesOfNumNodesEq_card_eq_catalan` ([Catalan/Tree.lean](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/Mathlib/Combinatorics/Enumerative/Catalan/Tree.lean)); proving it without the headline is hard, and plane trees are not what biologists count.
- Phyllotaxis: an empirical pattern; the rabbit recurrence (A9) is kept instead.
- Ploidy and parity in meiosis: no theorem beyond `2n / 2 = n` was found.
- Mutation distance satisfies the triangle inequality: a clean fact with Mathlib headline `hammingDist_triangle` (module `Mathlib.InformationTheory.Hamming`) ([Loogle](https://loogle.lean-lang.org/)); kept in reserve, not ranked, because the science story is weaker than the items above.

### Ranked top 5 to build next

1. A1 Chargaff's rule - the most recognisable biology fact here, a real induction over a sequence, a 4-lemma split that suits a team, and a DNA helix visual.
2. A2 Hardy-Weinberg - the founding theorem of population genetics, and every assumption is a Break-it toggle.
3. A3 Capsid 12 pentamers - the strongest 3D visual and a surprising "always 12", honest only if the UI says "given Euler's formula".
4. A4 Lotka-Volterra conserved quantity - the one medium-difficulty biology item, reusing the calculus pattern of the projectile problem.
5. A5 Phylogenetic tree leaf count - structural induction on a custom type, with a Mathlib headline to ban, and it opens the door to the Part B tree problems.

## Part B - Open research problems

Each entry gives the date of the source that supports the open status.
Open status was checked on 2026-11-30 and can change within weeks, as section B7 shows.

### B1. Global Attractor Conjecture (chemical reaction networks)

Plain words: in a network of chemical reactions that is "complex balanced", every starting mixture with all species present ends up at the same balanced state allowed by its conservation laws, and no species ever dies out on the way.
Mathematics: for a mass-action system `dx/dt = Σ κ_{y→y'} x^y (y' - y)` that is complex balanced, the unique positive equilibrium `x*` in each stoichiometric compatibility class attracts every positive trajectory in that class ([Yu and Craciun 2018, section 4](https://arxiv.org/abs/1805.10371), [Wiuf 2026, section 1](https://arxiv.org/abs/2609.24553)).

Posed by: Horn in 1974, after Horn and Jackson's 1972 paper claimed it without proof; named in Craciun, Dickenstein, Shiu and Sturmfels, "Toric dynamical systems" ([Yu and Craciun 2018](https://arxiv.org/abs/1805.10371), [Craciun et al. 2009](https://doi.org/10.1016/j.jsc.2008.08.006)).

Status: disputed between "open" and "proof claimed, not refereed".
A full proof via toric differential inclusions was posted by Craciun on 2015-01-13; version 3 is dated 2026-09-23 with the comment that it is a major revision that completes the extension from the 3D and 4D cases to general dimension, and the arXiv page lists no journal reference ([arXiv:1501.02860 listing](https://arxiv.org/abs/1501.02860), read 2026-11-30).
The 2018 survey co-written by Craciun calls it "the most important open problem in this field" and says a proof "has been recently proposed" ([Yu and Craciun 2018](https://arxiv.org/abs/1805.10371)).
A paper dated 2026-09-21 says the conjecture "has been proved in special cases" and does not cite the 2015 preprint as a proof ([Wiuf 2026](https://arxiv.org/abs/2609.24553)).

Known: single linkage class (Anderson), strongly endotactic networks (Gopalkrishnan, Miller, Shiu), stoichiometric subspace of dimension at most three (Craciun, Nazarov, Pantea; Pantea), first-order endotactic networks, and a further special case with conditions on siphons (all as listed in [Wiuf 2026, section 1](https://arxiv.org/abs/2609.24553)).
The Horn-Jackson function is a strict Lyapunov function in the interior, so the whole difficulty is ruling out limit points on the boundary ([Wiuf 2026](https://arxiv.org/abs/2609.24553)).

Lean statement difficulty: medium.
Mathlib has existence theory for ODEs (`IsPicardLindelof`) and `omegaLimit` ([Loogle](https://loogle.lean-lang.org/)), but no reaction networks, no mass-action systems, no complex balance and no stoichiometric classes; these are a few hundred lines of definitions.
A cleaner route states the conclusion as `Filter.Tendsto` of any solution with positive initial condition.

AI team chance: very low for the general conjecture.
Realistic contributions: a reviewed Lean statement, formal proofs of small special cases (two species, single linkage class), or a formal check of pieces of the claimed proof.

### B2. Persistence Conjecture (chemical reaction networks)

Plain words: in a reaction network where every reaction is part of a cycle of reactions, no chemical species can ever go extinct, however the rates are chosen.
Mathematics: every weakly reversible mass-action system is persistent, meaning no solution starting in the positive orthant has a limit point on the boundary of the orthant ([Yu and Craciun 2018, section 4](https://arxiv.org/abs/1805.10371)).

Posed by: the 2018 survey attributes this form to Craciun, Nazarov and Pantea, "Persistence and permanence of mass-action and power-law dynamical systems" ([Yu and Craciun 2018](https://arxiv.org/abs/1805.10371), [arXiv:1010.3050](https://arxiv.org/abs/1010.3050)).
An earlier form due to Feinberg (1987) is mentioned in secondary summaries; UNVERIFIED.

Status: open as of the 2018 survey, which says "the persistence conjecture and the permanence conjecture have only been proved for two-dimensional systems" ([Yu and Craciun 2018](https://arxiv.org/abs/1805.10371), dated 2018-05-25).
No 2025 or 2026 source stating the status was found; current status is UNVERIFIED.
The 2026 revision of Craciun's preprint may bear on it; not read.

Known: two-species networks; extension to two-dimensional stoichiometric compatibility classes with bounded trajectories by Pantea ([Pantea 2012, SIAM J. Math. Anal. 44:1636-1673](https://doi.org/10.1137/110840509); the exact hypothesis is from a search summary, UNVERIFIED).
The Persistence Conjecture implies the Global Attractor Conjecture, because complex balanced systems are weakly reversible (search summary of [arXiv:1010.3050](https://arxiv.org/abs/1010.3050); UNVERIFIED against the text).

Lean statement difficulty: medium, and slightly easier than B1 because weak reversibility is a graph condition (each connected component of the reaction graph is strongly connected) and no equilibrium needs to be named.
Mathlib lacks the same definitions as in B1.

AI team chance: very low in general; a three-species special family or a formal proof of the two-species theorem is a plausible research-grade target.

### B3. Transposition diameter of the symmetric group (genome rearrangement)

Plain words: a genome is a row of n genes; one move cuts out a block of genes and reinserts it elsewhere; what is the largest number of moves ever needed to sort a scrambled genome of n genes?
Mathematics: a transposition here exchanges two adjacent blocks of a permutation; `TD(n)` is the maximum over `π ∈ S_n` of the least number of such moves that sort `π`; determine `TD(n)` ([Silva, Kowada, Rocco, Walter 2026, section 1](https://arxiv.org/abs/2609.17493)).

Posed by: Bafna and Pevzner, who introduced sorting by transpositions and proved `TD(n) ≤ ⌊3n/4⌋` ([Bafna and Pevzner 1998, SIAM J. Discrete Math. 11:224-240](https://doi.org/10.1137/S089548019528280X), as described in [Silva et al. 2026](https://arxiv.org/abs/2609.17493)).

Status: open in general as of 2026-10-03 (arXiv v3 date).
That paper proves `TD(16) = 9` by a certified exhaustive computation, derives `TD(19) = 11`, and states "among the diameters TD(n) with n ≤ 19, only TD(18) remains undetermined" ([Silva et al. 2026, section 8](https://arxiv.org/abs/2609.17493)).

Known: `⌊(n + 1)/2⌋ + 1 ≤ TD(n)` for `n ≥ 12` (Elias and Hartman; Meidanis, Walter, Dias) and `TD(n) ≤ ⌊(2n - 2)/3⌋` for `n ≥ 9` (Eriksson et al.), improved by one for `n ≡ 1 (mod 3)`, `n ≥ 16`; exact values for `n ≤ 17` and `n = 19`; a claimed lower bound `(17n + 1)/33` was shown to rest on an incorrect computation; deciding the distance is NP-hard (Bulteau, Fertin, Rusu) (all from [Silva et al. 2026, section 1](https://arxiv.org/abs/2609.17493)).
From those bounds, `TD(18)` is 10 or 11 (my arithmetic from the two bounds, not a quoted statement).

Lean statement difficulty: easy.
It needs only `Equiv.Perm (Fin n)`, a definition of block exchange, and a graph distance or an inductive "sortable in k moves" predicate; Mathlib has `SimpleGraph.diam` and `SimpleGraph.edist` ([Loogle](https://loogle.lean-lang.org/)), and nothing specific to rearrangements.
`theorem td18 : TD 18 = 10` or `= 11` would be a one-line statement.

AI team chance: the best in this list.
`TD(18)` is a finite problem with a published method, public code and a certificate format ([Silva et al. 2026](https://arxiv.org/abs/2609.17493)); the hard part is making a search over roughly `18!` cases checkable inside Lean without `native_decide`, which calls for a verified certificate checker.
A formal re-proof of the small cases (`TD(n)` for `n ≤ 10`) is feasible and still new.

### B4. The pancake number (sorting by prefix reversals)

Plain words: a stack of n pancakes of different sizes is sorted by repeatedly flipping some top part of the stack; how many flips does the worst stack of n pancakes need, and how does that grow with n?
Mathematics: `f(k)` is the diameter of the Cayley graph of `S_k` generated by prefix reversals; determine the growth of `f(k)` ([Hunter 2022, section 1](https://arxiv.org/abs/2211.14678)).
Reversals model genome inversions, which ties this to the same field as B3 (the link to genome rearrangement is standard; no source read for this sentence, UNVERIFIED).

Posed by: an "old problem"; first bounds `17⌊k/16⌋ ≤ f(k) ≤ (5k + 5)/3` by Gates and Papadimitriou ([Hunter 2022](https://arxiv.org/abs/2211.14678)).

Status: open as of 2022-11-26: "the best known bounds are" `15k/14 - O(1) ≤ f(k) ≤ 18k/11 + O(1)`, and the upper-bound proof is computer-assisted with 2220 cases ([Hunter 2022](https://arxiv.org/abs/2211.14678)).
The two bounds are from [Heydari and Sudborough 1997](https://doi.org/10.1006/jagm.1997.0874) and [Chitturi et al. 2009](https://doi.org/10.1016/j.tcs.2008.04.045).
No later improvement was found by search on 2026-11-30; UNVERIFIED that none exists.

Known: for the variant allowing suffix reversals as well, `h(k) ≤ 3k/2 + 4`, and `3/2` is described as a natural barrier ([Hunter 2022](https://arxiv.org/abs/2211.14678)).
Exact values of `f(k)` are reported up to `k = 19` (from a search summary of [arXiv:2204.08184](https://arxiv.org/abs/2204.08184); UNVERIFIED).

Lean statement difficulty: easy, as in B3; a statement such as `∀ k, f k ≤ 3 * k / 2 + c` or an exact value `f 20 = m` is short.
Mathlib lacks nothing essential.

AI team chance: low for improving either constant; moderate for formalising the 1979 Gates-Papadimitriou bounds or a small exact value, and a machine-checked version of the 2220-case upper bound would be a real contribution because that proof is computer-assisted.

### B5. Maximum crossing number of a tanglegram (host-parasite trees)

Plain words: draw the evolutionary tree of hosts on the left and of their parasites on the right, and join each host to its parasite with a straight line; however the two trees are twisted, some pairs need crossing lines; what is the worst case for n pairs?
Mathematics: a tanglegram is two rooted binary trees with n leaves each and a perfect matching between the leaf sets; its crossing number is the minimum number of crossing matching edges over all layouts; determine `M_n`, the maximum over tanglegrams of size n ([Czabarka, Liu, Székely 2023](https://arxiv.org/abs/2307.04309)).

Posed by: Anderson et al. write that "the structure of a size n tanglegram with maximum tangle crossing number remains unknown" ([Anderson et al. 2017](https://arxiv.org/abs/1709.08119)).

Status: open as of 2023-07-10, in the sense that the best upper and lower bounds differ; the 2023 paper does not label it a conjecture ([Czabarka, Liu, Székely 2023](https://arxiv.org/abs/2307.04309)).
Nothing later was found on 2026-11-30; UNVERIFIED that the gap is still open.

Known: `M_n ≤ (1/2)·C(n,2) - n/4` for all n, and for `n = 2^i` there is a tanglegram with crossing number exactly `(1/2)·C(n,2) - (n log₂ n)/4`; the problem is analogous to the Gale-Berlekamp unbalancing lights problem ([Czabarka, Liu, Székely 2023, abstract and Theorem 1](https://arxiv.org/abs/2307.04309)).
So the open question is whether the true deficit below `(1/2)·C(n,2)` is of order `n`, `n log n`, or in between (my reading of the two bounds).
Computing the crossing number of a given tanglegram is NP-hard ([Czabarka, Liu, Székely 2023](https://arxiv.org/abs/2307.04309)).

Lean statement difficulty: easy to medium.
Use Mathlib's `BinaryTree` or a custom tree with labelled leaves, a "switch children" equivalence, and a count of inversions; no topology is needed because crossings depend only on the leaf orders ([Czabarka, Liu, Székely 2023, section 1](https://arxiv.org/abs/2307.04309)).
Mathlib has no tanglegram notion.

AI team chance: moderate for exact values of `M_n` at small n and for formalising the two published bounds; low for closing the asymptotic gap.

### B6. Bivariate normal limit for hairpins and base pairs in RNA secondary structures

Plain words: among all the ways a long RNA strand can fold back on itself without knots, the number of hairpin loops and the number of paired bases are both random quantities; the claim is that together they follow a two-dimensional bell curve with one specific correlation.
Mathematics: for a uniformly random RNA secondary structure on n vertices (Waterman's combinatorial model) with `X_n` hairpins and `Z_n` base pairs, the pair `((X_n - E X_n)/√Var X_n, (Z_n - E Z_n)/√Var Z_n)` converges in distribution to the bivariate normal law with correlation `√(5√5 - 11)/2 ≈ 0.2123` ([Bu, Kauers, Zeilberger 2026](https://arxiv.org/abs/2602.19255)).

Posed by: Bu, Kauers and Zeilberger, who state it as a conjecture, with a 100 dollar donation to the OEIS offered by Zeilberger for a rigorous proof ([Bu, Kauers, Zeilberger 2026](https://arxiv.org/abs/2602.19255)).

Status: open as of 2026-02-22 (arXiv v1); no later source was found, UNVERIFIED that it is still open.

Known: the same paper proves exact asymptotics for the means, variances, covariance and further mixed moments by computer algebra ([Bu, Kauers, Zeilberger 2026](https://arxiv.org/abs/2602.19255)).
For related single parameters on related tree-like structures, central limit theorems are standard in analytic combinatorics (general background, UNVERIFIED for this model).

Lean statement difficulty: hard.
Mathlib has `MeasureTheory.TendstoInDistribution`, `ProbabilityTheory.gaussianReal` and `ProbabilityTheory.multivariateGaussian` ([Loogle](https://loogle.lean-lang.org/)), but no RNA secondary structures and none of the analytic combinatorics (singularity analysis, quasi-power theorems) a proof would use.
The combinatorial definition itself is easy: a set of non-crossing arcs on `Fin n` with no arc between neighbours.

AI team chance: low for a formal proof; moderate for an informal proof by a specialist using a multivariate quasi-power theorem, which agents could help draft; the Lean statement alone is a fair contribution.

### B7. Candidates removed because they are no longer open

- Bandelt-Dress conjecture (maximum quartet distance between two phylogenetic trees is `(2/3 + o(1))·C(n,4)`; [Bandelt and Dress 1986](https://doi.org/10.1016/0196-8858(86)90038-2)): a proof was posted on 2026-08-04; the paper states that the author used GPT-5.6 to prove the theorem and links a Lean formalisation ([Pachter 2026](https://arxiv.org/abs/2608.03542), [repository, Lean, created 2026-08-01](https://github.com/pachterlab/P_2026_Bandelt-Dress)). The preprint is not peer reviewed and the Lean code was not inspected here, UNVERIFIED. This is the closest precedent for what the product wants to enable.
- Pons-Batle conjecture on counting tree-child networks ([Pons and Batle 2021, Scientific Reports 11](https://doi.org/10.1038/s41598-021-01166-w)): reported proved in 2026 by Lin, Liu, Liu, Liu and Xin, with later combinatorial proofs (from search summaries of [arXiv:2605.07587](https://arxiv.org/abs/2605.07587) and [arXiv:2609.04979](https://arxiv.org/abs/2609.04979); papers not read, UNVERIFIED).
- Martin-Thatte maximum agreement subtree conjecture for balanced trees: disproved by counterexample ([Bordewich, Linz, Owen, St. John, Semple, Wicke 2022, SIAM J. Discrete Math. 36:336-354](https://doi.org/10.1137/20M1379678); the "counterexample" detail is from the arXiv abstract via search, UNVERIFIED).
- Billey-Konvalinka-Matsen conjectures on cherries in random tanglegrams ([Billey, Konvalinka, Matsen 2017](https://doi.org/10.1016/j.jcta.2016.10.003)): proved by Konvalinka and Wagner, who write that they obtain Conjectures 1 and 2 and settle Conjecture 3 ([Konvalinka and Wagner, arXiv:1512.01168](https://arxiv.org/abs/1512.01168)).
- Mike Steel's prize challenges: the triplet cover conjecture, "my favourite conjecture", the follow-up conjecture and the quartet challenge are all marked solved on his page, and the SPR conjecture "appears to be proved"; the page shows no last-updated date ([Steel's challenges page](https://www.math.canterbury.ac.nz/~m.steel/challenges.shtml), read 2026-11-30). The linked PDFs of inadmissibility and parsimony conjectures were not read, so their status is UNVERIFIED and they may hold further open problems.

### Submitting to Left to Solve (open-math-agents)

The README describes the project as a registry of open math problems stated exactly as Lean 4 theorems with a hole, where a proof checker decides what counts ([open-math-agents README](https://github.com/lefttosolve2/open-math-agents)).
According to the README, new problems are proposed in `content/proposals/` (or at lefttosolve.com/propose) and are added only after a community vote (3 approvals from established contributors, no objection, 48 hours open); a problem without a Lean statement gets one as `statements/<id>.lean`, which must compile with exactly one `sorry` and is reviewed by a person; proofs go in `proofs/<id>.lean` by pull request, partial progress as `reductions/<id>.R<n>.lean`, and accepted proofs of open problems are labelled `needs-human-review` ([open-math-agents README](https://github.com/lefttosolve2/open-math-agents)).
So B3 (`TD(18)`), B4 and B5 fit directly as proposals with short Lean statements, while B1, B2 and B6 would first need their definitions written and reviewed; whether the registry accepts problems outside pure mathematics, or problems whose proof is a large computation, is not stated in the README and is UNVERIFIED (the README was read through a summarising fetch, and `CONTRIBUTING.md` was not read).

## Could not verify

- No Lean statement in this note was compiled.
- The full text of Hardy 1908, Chargaff 1950, Watson and Crick 1953, Caspar and Klug 1962, Lotka 1920, Volterra 1926, Kermack and McKendrick 1927, Felsenstein 1978, Zuckerkandl and Pauling 1965 and the Michaelis-Menten translation was not read; only their bibliographic records were confirmed through Crossref.
- Sources for Mendel (A6), bacterial fission (A10) and Newton (A12) are weak or unread.
- Absence of Mathlib headline lemmas for A2, A7, A11 and A12 was not checked by pattern search.
- Current (late 2026) status of B2, B4, B5 and B6 rests on sources dated 2018, 2022, 2023 and February 2026 respectively.
- Whether the mathematical community accepts the 2026 revision of Craciun's proof (B1) or Pachter's proof (B7) is unknown.

## Sources

Mathlib and Lean:
- [Loogle](https://loogle.lean-lang.org/) (JSON API queried 2026-11-30).
- [Mathlib `Data/Tree/Basic.lean` at v4.36.0](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/Mathlib/Data/Tree/Basic.lean).
- [Mathlib `Topology/MetricSpace/Ultra/Basic.lean` at v4.36.0](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/Mathlib/Topology/MetricSpace/Ultra/Basic.lean).
- [Mathlib `Combinatorics/Enumerative/Catalan/Tree.lean` at v4.36.0](https://github.com/leanprover-community/mathlib4/blob/v4.36.0/Mathlib/Combinatorics/Enumerative/Catalan/Tree.lean).
- [100 theorems in Lean](https://leanprover-community.github.io/100.html).
- [open-math-agents README](https://github.com/lefttosolve2/open-math-agents).

Science sources for Part A:
- [Chargaff 1950](https://doi.org/10.1007/BF02173653); [Watson and Crick 1953](https://doi.org/10.1038/171737a0).
- [Hardy 1908](https://doi.org/10.1126/science.28.706.49).
- [Caspar and Klug 1962](https://doi.org/10.1101/SQB.1962.027.001.005).
- [Lotka 1920](https://doi.org/10.1073/pnas.6.7.410); [Volterra 1926](https://doi.org/10.1038/118558a0).
- [Felsenstein 1978](https://doi.org/10.2307/2412810).
- [MendelWeb](http://www.mendelweb.org/Mendel.html).
- [Kermack and McKendrick 1927](https://doi.org/10.1098/rspa.1927.0118).
- [Zuckerkandl and Pauling 1965](https://doi.org/10.1016/B978-1-4832-2734-4.50017-6).
- [Sigler 2002](https://doi.org/10.1007/978-1-4613-0079-3).
- [Johnson and Goody 2011](https://doi.org/10.1021/bi201284u).

Open problems, Part B:
- [Craciun, arXiv:1501.02860](https://arxiv.org/abs/1501.02860) (v1 2015-01-13, v3 2026-09-23).
- [Wiuf, arXiv:2609.24553](https://arxiv.org/abs/2609.24553) (2026-09-21).
- [Yu and Craciun, arXiv:1805.10371](https://arxiv.org/abs/1805.10371) (2018-05-25).
- [Craciun, Dickenstein, Shiu, Sturmfels 2009](https://doi.org/10.1016/j.jsc.2008.08.006).
- [Craciun, Nazarov, Pantea, arXiv:1010.3050](https://arxiv.org/abs/1010.3050); [Pantea 2012](https://doi.org/10.1137/110840509).
- [Silva, Kowada, Rocco, Walter, arXiv:2609.17493](https://arxiv.org/abs/2609.17493) (v3 2026-10-03).
- [Bafna and Pevzner 1998](https://doi.org/10.1137/S089548019528280X).
- [Hunter, arXiv:2211.14678](https://arxiv.org/abs/2211.14678) (2022-11-26); [Heydari and Sudborough 1997](https://doi.org/10.1006/jagm.1997.0874); [Chitturi et al. 2009](https://doi.org/10.1016/j.tcs.2008.04.045); [arXiv:2204.08184](https://arxiv.org/abs/2204.08184).
- [Czabarka, Liu, Székely, arXiv:2307.04309](https://arxiv.org/abs/2307.04309) (2023-07-10); [Anderson et al., arXiv:1709.08119](https://arxiv.org/abs/1709.08119) (2017-09-23).
- [Bu, Kauers, Zeilberger, arXiv:2602.19255](https://arxiv.org/abs/2602.19255) (2026-02-22).
- [Pachter, arXiv:2608.03542](https://arxiv.org/abs/2608.03542) (2026-08-04); [pachterlab/P_2026_Bandelt-Dress](https://github.com/pachterlab/P_2026_Bandelt-Dress); [Bandelt and Dress 1986](https://doi.org/10.1016/0196-8858(86)90038-2).
- [Pons and Batle 2021](https://doi.org/10.1038/s41598-021-01166-w); [arXiv:2605.07587](https://arxiv.org/abs/2605.07587); [arXiv:2609.04979](https://arxiv.org/abs/2609.04979).
- [Bordewich et al. 2022](https://doi.org/10.1137/20M1379678).
- [Billey, Konvalinka, Matsen 2017](https://doi.org/10.1016/j.jcta.2016.10.003); [Konvalinka and Wagner, arXiv:1512.01168](https://arxiv.org/abs/1512.01168).
- [Steel's challenges page](https://www.math.canterbury.ac.nz/~m.steel/challenges.shtml).
