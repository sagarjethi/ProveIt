# Lean 4 feasibility: five science-flavoured theorems with a no-shortcut rule

Date: 2026-11-30.
Scope: the Lean 4 + Mathlib side of the local multi-agent proving app.
Method: lemma names were checked against Mathlib `master` source on GitHub and against the Loogle JSON API (`https://loogle.lean-lang.org/json?q=<name>`), which indexes current Mathlib.
Nothing here was compiled locally; Lean statements and code sketches are therefore marked UNVERIFIED where they have not been type-checked.

## Summary

- All five problems are feasible in Lean 4 + Mathlib, and all four named headline lemmas exist in current Mathlib with the expected names ([Loogle](https://loogle.lean-lang.org/), [Pigeonhole.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/Pigeonhole.lean), [DegreeSum.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/SimpleGraph/DegreeSum.lean), [Triangle.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)).
- Problem 1 (odd sum) has no headline lemma in Mathlib: Loogle finds zero declarations matching `∑ i ∈ Finset.range ?n, (2 * i + 1) = ?n ^ 2` or `= ?n * ?n` ([Loogle](https://loogle.lean-lang.org/)).
- Difficulty ranking, easiest first: 1 (odd sum), 5 (energy), 2 (pigeonhole), 3 (handshake), 4 (triangle angle sum).
- Problem 4 is by far the hardest without the headline lemma, because Mathlib's own proof rests on a parallelogram-split lemma whose key cosine helper is `private` ([Triangle.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)).
- For problem 5, plain Mathlib calculus (`HasDerivAt`, `deriv`) is simpler than PhysLean, which has moved to `leanprover-community/physlib` and has no constant-gravity projectile ([physlib](https://github.com/leanprover-community/physlib)).
- Recommended no-shortcut enforcement: a small Lean metaprogram that lists every constant referenced by the submitted theorem (recursing through the submission's own helper declarations), compared in the app against a per-problem ban list, plus an axiom whitelist, a statement guard and a text lint as defence in depth.
- This mirrors how Left to Solve's checker already works (a custom `getUsedConstants` traversal plus `#print axioms` plus a lint) ([oma_audit.lean](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/oma_audit.lean), [check.sh](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/check.sh)).
- Toolchain: pin Lean `v4.36.0`, Mathlib tag `v4.36.0` and REPL tag `v4.36.0`; Mathlib `master` is already on `v4.37.0-rc1` ([mathlib lean-toolchain](https://github.com/leanprover-community/mathlib4/blob/master/lean-toolchain), [mathlib tags](https://github.com/leanprover-community/mathlib4/tags), [repl tags](https://github.com/leanprover-community/repl/tags)).
- `lean --json` exists and reports messages as JSON, one per line ([Shell.lean](https://github.com/leanprover/lean4/blob/master/src/Lean/Shell.lean)); the Lean REPL gives a JSON stdin/stdout protocol with reusable environments, which is the right engine for fast checks from Node ([repl README](https://github.com/leanprover-community/repl)).
- lean-lsp-mcp plugs directly into the Claude Agent SDK as a stdio MCP server via `uvx lean-lsp-mcp` and exposes goal state, diagnostics, multi-attempt, `lean_verify` and LeanSearch/Loogle search ([lean-lsp-mcp](https://github.com/oOo0oOo/lean-lsp-mcp), [Agent SDK MCP docs](https://code.claude.com/docs/en/agent-sdk/mcp)).

## Per-problem

Mathlib docs links below use the anchor form `https://leanprover-community.github.io/mathlib4_docs/<Module path>.html#<Full.Name>`; the module pages were confirmed to resolve (HTTP 200) and the `Fintype.exists_lt_card_fiber_of_mul_lt_card` anchor was confirmed present in the page HTML ([Pigeonhole docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Combinatorics/Pigeonhole.html#Fintype.exists_lt_card_fiber_of_mul_lt_card)).

### Problem 1: sum of the first n odd numbers is n^2 (Galileo)

Statement (UNVERIFIED, not compiled):

```lean
import Mathlib

open Finset in
theorem galileo_odd_sum (n : ℕ) : ∑ i ∈ range n, (2 * i + 1) = n ^ 2 := by
  sorry
```

Headline lemma: none exists in Mathlib.
Loogle returns 0 matches for both `⊢ ∑ i ∈ Finset.range ?n, (2 * i + 1) = ?n ^ 2` and `... = ?n * ?n` ([Loogle](https://loogle.lean-lang.org/)).
Suggested bans (the Gauss-sum shortcut route):

- `Finset.sum_range_id_mul_two` : `(∑ i ∈ range n, i) * 2 = n * (n - 1)` ([source line 175](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Algebra/BigOperators/Intervals.lean), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/BigOperators/Intervals.html#Finset.sum_range_id_mul_two)).
- `Finset.sum_range_id` : `∑ i ∈ range n, i = n * (n - 1) / 2` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/BigOperators/Intervals.html#Finset.sum_range_id)).
- Optional: `Finset.sum_range_induction`, which turns the whole problem into a single application with a closed form `s n = n ^ 2` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/BigOperators/Group/Finset/Basic.html#Finset.sum_range_induction)).

Decomposition (3 lemmas):

1. Step lemma: `∑ i ∈ range (n+1), (2*i+1) = ∑ i ∈ range n, (2*i+1) + (2*n+1)`, by `Finset.sum_range_succ` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/BigOperators/Group/Finset/Basic.html#Finset.sum_range_succ)).
2. Algebra lemma: `n ^ 2 + (2 * n + 1) = (n + 1) ^ 2`, by `ring`.
3. Assembly: induction on `n`, base case `simp`, step uses 1, the induction hypothesis and 2.

Difficulty: trivial.
A competent agent can close it in one line with `induction` plus `Finset.sum_range_succ` and `ring`, so the "team" story is thin; the splitter role is mostly theatre here (UNVERIFIED that the one-liner compiles unchanged).
A richer variant for the demo: state it over `ℝ` as distance fallen in unit time intervals, `d k = (g/2) * (2k+1)`, and prove the total equals `(g/2) * n^2` (UNVERIFIED wording).

### Problem 2: codon pigeonhole (64 codons onto 21 amino-acid classes)

Statement (UNVERIFIED, not compiled):

```lean
import Mathlib

abbrev Codon := Fin 4 × Fin 4 × Fin 4
abbrev AminoClass := Fin 21   -- 20 amino acids + stop

theorem codon_pigeonhole (f : Codon → AminoClass) :
    ∃ y : AminoClass, 3 < (Finset.univ.filter (fun x => f x = y)).card := by
  sorry
```

Note `21 * 3 = 63 < 64`, so some fiber has at least 4 elements.
Mathlib writes the fiber as `#{x | f x = y}`, which is notation for the same filtered `Finset.univ` card ([Loogle type of Fintype.exists_lt_card_fiber_of_mul_lt_card](https://loogle.lean-lang.org/)).

Headline lemmas to ban (verified names):

- `Fintype.exists_lt_card_fiber_of_mul_lt_card` : `(f : α → β) (hn : card β * n < card α) : ∃ y, n < #{x | f x = y}` ([source line 391](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/Pigeonhole.lean), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Combinatorics/Pigeonhole.html#Fintype.exists_lt_card_fiber_of_mul_lt_card)).
- `Finset.exists_lt_card_fiber_of_mul_lt_card_of_maps_to` : `(hf : ∀ a ∈ s, f a ∈ t) (hn : #t * n < #s) : ∃ y ∈ t, n < #{x ∈ s | f x = y}` ([source line 234](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/Pigeonhole.lean)).
- Recommended: ban every declaration in `Mathlib/Combinatorics/Pigeonhole.lean`, because the `nsmul`, `le`, and sum-weighted variants are equally direct shortcuts.
  That file declares, in namespace `Finset`: `exists_lt_sum_fiber_of_maps_to_of_nsmul_lt_sum`, `exists_sum_fiber_lt_of_maps_to_of_sum_lt_nsmul`, `exists_lt_sum_fiber_of_sum_fiber_nonpos_of_nsmul_lt_sum`, `exists_sum_fiber_lt_of_sum_fiber_nonneg_of_sum_lt_nsmul`, `exists_le_sum_fiber_of_maps_to_of_nsmul_le_sum`, `exists_sum_fiber_le_of_maps_to_of_sum_le_nsmul`, `exists_le_sum_fiber_of_sum_fiber_nonpos_of_nsmul_le_sum`, `exists_sum_fiber_le_of_sum_fiber_nonneg_of_sum_le_nsmul`, `exists_lt_card_fiber_of_nsmul_lt_card_of_maps_to`, `exists_lt_card_fiber_of_mul_lt_card_of_maps_to`, `exists_card_fiber_lt_of_card_lt_nsmul`, `exists_card_fiber_lt_of_card_lt_mul`, `exists_le_card_fiber_of_nsmul_le_card_of_maps_to`, `exists_le_card_fiber_of_mul_le_card_of_maps_to`, `exists_card_fiber_le_of_card_le_nsmul`, `exists_card_fiber_le_of_card_le_mul`, `exists_mem_exists_mem_inf'_card_lt`; and in namespace `Fintype`: `exists_lt_sum_fiber_of_nsmul_lt_sum`, `exists_le_sum_fiber_of_nsmul_le_sum`, `exists_sum_fiber_lt_of_sum_lt_nsmul`, `exists_sum_fiber_le_of_sum_le_nsmul`, `exists_lt_card_fiber_of_nsmul_lt_card`, `exists_lt_card_fiber_of_mul_lt_card`, `exists_card_fiber_lt_of_card_lt_nsmul`, `exists_card_fiber_lt_of_card_lt_mul`, `exists_le_card_fiber_of_nsmul_le_card`, `exists_le_card_fiber_of_mul_le_card`, `exists_card_fiber_le_of_card_le_nsmul`, `exists_card_fiber_le_of_card_le_mul` ([Pigeonhole.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/Pigeonhole.lean)).
  The ban list can be generated mechanically by listing constants whose module is `Mathlib.Combinatorics.Pigeonhole` (see No-shortcut enforcement).

Decomposition (4 lemmas):

1. Cardinality: `Fintype.card Codon = 64`, via `Fintype.card_prod` and `Fintype.card_fin`, or `rfl`/`decide` ([card_prod docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Data/Fintype/Prod.html#Fintype.card_prod), [card_fin docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Data/Fintype/Card.html#Fintype.card_fin)).
2. Double counting: `#univ = ∑ y, #{x | f x = y}`, via `Finset.card_eq_sum_card_fiberwise` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/BigOperators/Group/Finset/Basic.html#Finset.card_eq_sum_card_fiberwise)).
3. Bound: if every fiber has card at most 3 then the sum is at most `21 * 3`, via `Finset.sum_le_card_nsmul` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/Order/BigOperators/Group/Finset.html#Finset.sum_le_card_nsmul)).
4. Assembly: by contradiction (`by_contra` + `push_neg`), combine 1-3 with `omega`.

Difficulty: easy to medium.
Brute force is impossible (there are `21^64` functions), so `decide` cannot shortcut it.

### Problem 3: handshake corollary (molecules)

Statement (UNVERIFIED, not compiled):

```lean
import Mathlib

theorem molecule_handshake {V : Type*} [Fintype V] (G : SimpleGraph V) [DecidableRel G.Adj] :
    Even (Finset.univ.filter (fun v => Odd (G.degree v))).card := by
  sorry
```

This is exactly the type of the Mathlib lemma `SimpleGraph.even_card_odd_degree_vertices : Even #{v | Odd (G.degree v)}` ([source line 125](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/SimpleGraph/DegreeSum.lean), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Combinatorics/SimpleGraph/DegreeSum.html#SimpleGraph.even_card_odd_degree_vertices)).

Headline lemmas to ban:

- `SimpleGraph.even_card_odd_degree_vertices` (the headline, docstring "The handshaking lemma") ([DegreeSum.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/SimpleGraph/DegreeSum.lean)).
- `SimpleGraph.odd_card_odd_degree_vertices_ne` (a direct corollary) ([DegreeSum.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/SimpleGraph/DegreeSum.lean)).
- `Finset.odd_sum_iff_odd_card_odd` : `Odd (∑ i ∈ s, f i) ↔ Odd #{x ∈ s | Odd (f x)}` and `Finset.even_sum_iff_even_card_odd`, which reduce the problem to one line after the degree-sum formula ([Loogle](https://loogle.lean-lang.org/), module `Mathlib.Algebra.BigOperators.Ring.Nat`).
- Policy choice (two difficulty levels):
  - Level "physics input allowed": allow `SimpleGraph.sum_degrees_eq_twice_card_edges : ∑ v, G.degree v = 2 * #G.edgeFinset` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Combinatorics/SimpleGraph/DegreeSum.html#SimpleGraph.sum_degrees_eq_twice_card_edges)).
  - Level "from scratch": also ban `sum_degrees_eq_twice_card_edges`, `dart_card_eq_sum_degrees` and `dart_card_eq_twice_card_edges` (all in [DegreeSum.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/SimpleGraph/DegreeSum.lean)), forcing a double count over darts or edges.

Decomposition (4 lemmas, "physics input allowed" level):

1. Degree sum: `∑ v, G.degree v = 2 * #G.edgeFinset` (cite, or prove via darts at the harder level).
2. Split the sum: `∑ v, deg v = ∑ v ∈ odd, deg v + ∑ v ∈ even, deg v`, via `Finset.sum_filter_add_sum_filter_not` ([Loogle](https://loogle.lean-lang.org/), module `Mathlib.Algebra.BigOperators.Group.Finset.Basic`).
3. Parity of parts: the even-degree part is even; the odd-degree part has the same parity as its number of terms (induction on the finset, or cast to `ZMod 2` and use `Finset.card_filter` / `Finset.sum_boole`) ([Loogle](https://loogle.lean-lang.org/)).
4. Assembly: even total minus even part is even, so the count of odd-degree vertices is even (`Nat.even_add`, `Nat.even_sub`) ([Loogle](https://loogle.lean-lang.org/), module `Mathlib.Algebra.Group.Nat.Even`).

Difficulty: medium at the "physics input allowed" level; medium to hard "from scratch".

Modelling molecules (double bonds make multigraphs):

- Mathlib has no `Multigraph` type (Loogle: unknown identifier `Multigraph`); it has `SimpleGraph` and `Digraph` (module `Mathlib.Combinatorics.Digraph.Basic`) ([Loogle](https://loogle.lean-lang.org/)).
- Option A (recommended for the demo): use `SimpleGraph` and model the bond skeleton only; degree counts neighbouring atoms, not valence; say so explicitly in the UI.
- Option B (more faithful, stretch goal): a hand-rolled multigraph as an edge type with endpoints, where a double bond is two edges, and prove the general handshake over it from scratch.
  No Mathlib headline exists for this form, so the no-shortcut rule is automatic, but the agents must also build the double-counting lemma.
  Sketch (UNVERIFIED, not compiled):

  ```lean
  theorem multigraph_handshake {V E : Type*} [Fintype V] [Fintype E] [DecidableEq V]
      (ends : E → V × V) (loopless : ∀ e, (ends e).1 ≠ (ends e).2) :
      Even (Finset.univ.filter (fun v =>
        Odd (Finset.univ.filter (fun e => (ends e).1 = v ∨ (ends e).2 = v)).card)).card := by
    sorry
  ```

- Option C: bond-order weights `w : Sym2 V → ℕ` on a `SimpleGraph`, with valence `∑ w`; elegant but more definitions for agents to fight with (UNVERIFIED effort).

### Problem 4: Euclidean triangle angle sum is pi

Statement (UNVERIFIED, not compiled):

```lean
import Mathlib

open EuclideanGeometry in
theorem triangle_angle_sum {V P : Type*} [NormedAddCommGroup V] [InnerProductSpace ℝ V]
    [MetricSpace P] [NormedAddTorsor V P] (A B C : P) (hAB : A ≠ B) :
    ∠ B A C + ∠ A C B + ∠ C B A = Real.pi := by
  sorry
```

The `∠` notation is `scoped` in namespace `EuclideanGeometry`, so `open EuclideanGeometry` is required ([Affine.lean line 47](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Angle/Unoriented/Affine.lean)).
Mathlib's version needs only one pair of distinct vertices (`p₂ ≠ p₁`) and covers degenerate triangles ([Triangle.lean line 315](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)).
A concrete-plane variant over `EuclideanSpace ℝ (Fin 2)` is possible but does not make the proof easier.

Headline lemmas to ban:

- `EuclideanGeometry.angle_add_angle_add_angle_eq_pi {p₁ p₂ : P} (p₃ : P) (h : p₂ ≠ p₁) : ∠ p₁ p₂ p₃ + ∠ p₂ p₃ p₁ + ∠ p₃ p₁ p₂ = π` ([source](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Geometry/Euclidean/Triangle.html#EuclideanGeometry.angle_add_angle_add_angle_eq_pi)).
- `InnerProductGeometry.angle_add_angle_sub_add_angle_sub_eq_pi` (the vector form it is proved from) ([source line 186](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean), [docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Geometry/Euclidean/Triangle.html#InnerProductGeometry.angle_add_angle_sub_add_angle_sub_eq_pi)).
- `EuclideanGeometry.oangle_add_oangle_add_oangle_eq_pi` and `Orientation.oangle_add_cyc3_neg_left` (oriented-angle route) ([Triangle.lean line 333](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean), [Loogle](https://loogle.lean-lang.org/)).
- `EuclideanGeometry.exterior_angle_eq_angle_add_angle` (a proxy: exterior angle plus supplementary angle gives the sum immediately) ([Triangle.lean line 326](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)).
- Policy choice: `InnerProductGeometry.angle_eq_angle_add_add_angle_add (x) (hy : y ≠ 0) : angle x y = angle x (x + y) + angle y (x + y)` (parallelogram split) is the real mathematical content ([Triangle.lean line 152](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)).
  Its proof relies on `cos_angle_eq_cos_angle_add_add_angle_add`, which is declared `private` ([Triangle.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)), so banning the parallelogram lemma forces agents to redo cosine/sine identity work with `InnerProductGeometry.cos_angle`, `Real.Angle.cos_sin_inj` and friends.
  Recommendation: allow it for the demo, ban it only in a "hard mode".

Decomposition (4 lemmas, parallelogram lemma allowed), mirroring Mathlib's own proof structure:

1. Vector parallelogram split (cite `angle_eq_angle_add_add_angle_add`, or prove in hard mode).
2. Vector triangle sum: `angle x y + angle x (x - y) + angle y (y - x) = π` from 1 with `x := x - y`, then `sub_add_cancel`, `InnerProductGeometry.angle_neg_right`, `angle_comm`, `linear_combination` ([Triangle.lean lines 186-192](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean), [angle_neg_right](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Geometry/Euclidean/Angle/Unoriented/Basic.html#InnerProductGeometry.angle_neg_right)).
3. Point-to-vector translation: unfold `EuclideanGeometry.angle` (defined as the vector angle of `p₁ -ᵥ p₂` and `p₃ -ᵥ p₂`) and rewrite with `neg_vsub_eq_vsub_rev`, `vsub_sub_vsub_cancel_right` ([Affine.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Angle/Unoriented/Affine.lean), [Triangle.lean lines 315-322](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean)).
4. Assembly with `EuclideanGeometry.angle_comm` to reorder vertex names ([Loogle](https://loogle.lean-lang.org/)).

Difficulty: hard (with the parallelogram lemma allowed); very hard in hard mode.
This is the problem most likely to stall a live demo; keep a known-good fallback proof ready.

### Problem 5: energy conservation for constant-gravity projectile

Statement (UNVERIFIED, not compiled):

```lean
import Mathlib

noncomputable section

def height (h0 v0 g : ℝ) (t : ℝ) : ℝ := h0 + v0 * t - g * t ^ 2 / 2
def velocity (h0 v0 g : ℝ) (t : ℝ) : ℝ := deriv (height h0 v0 g) t
def energy (m h0 v0 g : ℝ) (t : ℝ) : ℝ :=
  1 / 2 * m * velocity h0 v0 g t ^ 2 + m * g * height h0 v0 g t

theorem energy_conserved (m h0 v0 g t : ℝ) :
    energy m h0 v0 g t = energy m h0 v0 g 0 := by
  sorry

theorem energy_deriv_zero (m h0 v0 g t : ℝ) :
    deriv (energy m h0 v0 g) t = 0 := by
  sorry
```

Headline lemma: none; Mathlib has no projectile or energy theorem, and the PhysLean/Physlib library does not have one either (see below).
Suggested bans: none needed; optionally ban the `Polynomial.deriv` bridge so agents cannot convert to polynomial derivatives in one step ([Loogle](https://loogle.lean-lang.org/), module `Mathlib.Analysis.Calculus.Deriv.Polynomial`).

Decomposition (4 lemmas):

1. `HasDerivAt (height h0 v0 g) (v0 - g * t) t`, built from `hasDerivAt_id`, `HasDerivAt.const_mul`, `HasDerivAt.pow`, `HasDerivAt.add`/`sub` ([hasDerivAt_id docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Analysis/Calculus/Deriv/Basic.html#hasDerivAt_id), [HasDerivAt.mul docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Analysis/Calculus/Deriv/Mul.html#HasDerivAt.mul)).
2. `velocity h0 v0 g t = v0 - g * t`, from 1 by `HasDerivAt.deriv` ([docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Analysis/Calculus/Deriv/Basic.html#HasDerivAt.deriv)).
3. Closed form: `energy m h0 v0 g t = 1/2 * m * v0 ^ 2 + m * g * h0`, by `simp only [energy, height, lemma 2]` then `ring`.
4. Assembly: `energy_conserved` is 3 at `t` and at `0`; `energy_deriv_zero` follows by rewriting `energy` as a constant function (`funext` with 3) then `deriv_const`.
   The mean value route via `is_const_of_deriv_eq_zero` is available but unnecessary ([MeanValue docs](https://leanprover-community.github.io/mathlib4_docs/Mathlib/Analysis/Calculus/MeanValue.html#is_const_of_deriv_eq_zero)).

Difficulty: easy to medium; the friction is API naming for derivative lemmas, which is where search tools (Loogle, LeanSearch) earn their place in the demo.

PhysLean recommendation:

- PhysLean has been renamed and moved: `HEPLean/PhysLean` now redirects to `leanprover-community/physlib` ("A project to digitalise results from physics into Lean.") ([GitHub API for HEPLean/PhysLean](https://api.github.com/repos/HEPLean/PhysLean), [physlib](https://github.com/leanprover-community/physlib)).
- Its `ClassicalMechanics` folder covers free particle, harmonic oscillator (including an energy file), damped oscillator, Lagrangian/Hamiltonian mechanics, Euler-Lagrange and orbital vis-viva, but no constant-gravity projectile ([physlib tree](https://github.com/leanprover-community/physlib/tree/master/Physlib/ClassicalMechanics)).
- The closest analogue, `FreeParticle/Basic.lean`, proves `kineticEnergy_conserved` for zero acceleration in 1D, and builds on Physlib's own `Time` derivative layer (`Physlib.SpaceAndTime.Time.Derivatives`) ([FreeParticle/Basic.lean](https://github.com/leanprover-community/physlib/blob/master/Physlib/ClassicalMechanics/FreeParticle/Basic.lean)).
- Physlib pins `leanprover/lean4:v4.36.0` and Mathlib `v4.36.0`, and adds a second large dependency to build and cache ([physlib lean-toolchain](https://github.com/leanprover-community/physlib/blob/master/lean-toolchain), [physlib lakefile.toml](https://github.com/leanprover-community/physlib/blob/master/lakefile.toml)).
- Recommendation: use plain Mathlib `deriv`/`HasDerivAt` over `ℝ → ℝ`.
  It needs no extra dependency, the statement reads like a textbook, and every step is standard Mathlib calculus.
  Mention Physlib in the pitch as the natural next step for richer physics.

## No-shortcut enforcement

### What does not work on its own

- `#print axioms` reports only axioms (`propext`, `Classical.choice`, `Quot.sound`, `sorryAx`), not which lemmas were used ([CollectAxioms.lean](https://github.com/leanprover/lean4/blob/master/src/Lean/Util/CollectAxioms.lean)).
- A text blacklist on the proof source is bypassable: `simp`, `exact?`, `aesop`, `grind` or `apply?` can find and insert the banned lemma without its name appearing in the source, and a local `alias`/wrapper or `open ... renaming` can hide it.
  Text checks remain useful only as defence in depth (see below).

### Recommended: walk the elaborated proof term

Lean's own axiom collector shows the pattern: for each constant it reads the declaration from the environment and recurses into `Expr.getUsedConstants` of its type and value ([CollectAxioms.lean](https://github.com/leanprover/lean4/blob/master/src/Lean/Util/CollectAxioms.lean)).
Left to Solve ships a near-identical custom traversal (`omaCollect`) as a Lean `elab` command appended to the submitted file ([oma_audit.lean](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/oma_audit.lean)).

Important caveat, the module system: current Mathlib files start with `module` and use `public import` ([Pigeonhole.lean header](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/Pigeonhole.lean)).
Lean's `CollectAxioms` explicitly uses pre-computed per-module entries so that "axiom collection never crosses module boundaries" ([CollectAxioms.lean](https://github.com/leanprover/lean4/blob/master/src/Lean/Util/CollectAxioms.lean)), and the reference manual says non-exposed bodies are not visible across modules ([Lean reference: Modules and Visibility](https://lean-lang.org/doc/reference/latest/Source-Files-and-Modules/)).
Therefore do not rely on walking into Mathlib proof bodies to find transitive uses of a banned lemma: whether imported theorem values are available to a non-module root file is UNVERIFIED and must be tested on day 1.

Design that does not depend on that caveat:

1. Collect every constant referenced by the target theorem, recursing only into declarations created in the submission itself (the agent's helper lemmas and tactic-generated auxiliary lemmas); treat every imported constant as a leaf.
   This catches the banned lemma whether it was written by hand, found by `simp`/`exact?`, or hidden behind a local wrapper.
2. Compare the referenced set in the app (TypeScript) against a per-problem ban list held in app config.
3. Make the ban list cover proxies: the headline, its sibling variants (whole-module bans such as `Mathlib.Combinatorics.Pigeonhole`), and the known one-step corollaries listed per problem above.
   Proxies can be found offline by grepping Mathlib source for call sites of the headline (for example `angle_add_angle_add_angle_eq_pi` is used by `exterior_angle_eq_angle_add_angle` and several `dist_lt_of_angle_lt`-style lemmas ([Triangle.lean](https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean))).
   A module-level ban can be implemented by also emitting each referenced constant's module name (`env.getModuleIdxFor?` plus `env.header.moduleNames`; UNVERIFIED exact API).
4. Axiom whitelist: reject anything beyond `propext`, `Classical.choice`, `Quot.sound` (Left to Solve uses exactly this set ([check.sh](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/check.sh), [join.txt](https://lefttosolve.com/join.txt))).
5. Statement guard: append `example : <canonical statement> := <agent's theorem name>` after the submission so the agent cannot weaken or alter the statement; Left to Solve's `check.sh` does exactly this ([check.sh](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/check.sh)).
6. Text lint as defence in depth: forbid `sorry`, `admit`, `axiom`, `native_decide`, `unsafe`, `implemented_by`, `extern`, `macro`, `syntax`, `elab`, `run_cmd`, `#eval`, `attribute`, `opaque`, `set_option debug.*` and any import other than `import Mathlib` (adapted from the Left to Solve rules ([join.txt](https://lefttosolve.com/join.txt)) and lean-lsp-mcp's `lean_verify` source scan ([tools.md](https://github.com/oOo0oOo/lean-lsp-mcp/blob/main/docs/tools.md))).

Code sketch (UNVERIFIED, not compiled; adapted from `omaCollect` and `CollectAxioms`):

```lean
import Lean
open Lean Elab Command

/-- Constants referenced by `c`. Recurses only into declarations of the current file;
imported constants (Mathlib) are recorded but not entered. -/
private partial def refsOf (c : Name) : StateT (NameSet × NameSet) CoreM Unit := do
  if (← get).1.contains c then return
  modify fun (seen, refs) => (seen.insert c, refs.insert c)
  let env ← getEnv
  if (env.getModuleIdxFor? c).isSome then return   -- imported: leaf
  let go (e : Expr) : StateT (NameSet × NameSet) CoreM Unit :=
    e.getUsedConstants.forM refsOf
  match env.find? c with
  | some (.thmInfo t)    => do go t.type; go t.value
  | some (.defnInfo d)   => do go d.type; go d.value
  | some (.opaqueInfo o) => do go o.type; go o.value
  | some (.axiomInfo a)  => go a.type
  | some (.inductInfo i) => do go i.type; i.ctors.forM refsOf
  | some (.ctorInfo k)   => go k.type
  | some (.recInfo r)    => go r.type
  | _                    => pure ()

/-- Prints one line `REFS <json array>` for the app to parse. -/
elab "#print_refs " id:ident : command => do
  let c ← liftCoreM <| realizeGlobalConstNoOverloadWithInfo id
  let ((), (_, refs)) ← liftCoreM <| (refsOf c).run ({}, {})
  let names := refs.toList.map (fun n => Json.str n.toString)
  logInfo m!"REFS {(Json.arr names.toArray).compress}"
```

App-side flow: concatenate `submission ++ guard ++ audit.lean ++ "#print_refs <thm>\n#print axioms <thm>"`, compile once (REPL or `lake env lean --json`), parse the `REFS` and axioms messages, intersect with the ban list.
The audit code should live in a precompiled module of the app's Lean project (imported by the harness, not pasted), so agents cannot see or redefine it; the text lint must then forbid redefining `#print_refs` (no `elab`/`macro`/`syntax` allowed anyway).
Running the audit in a separate harness file that imports the compiled submission module would be even stronger, because the submission then cannot influence the auditor at all (UNVERIFIED cost: needs a `lake build` of the submission module per attempt).

## Toolchain + REPL

Install and project setup:

- elan: `curl https://elan.lean-lang.org/elan-init.sh -sSf | sh` ([elan README](https://github.com/leanprover/elan)).
- New Mathlib project: `lake new <name> math` generates a package that already depends on Mathlib ([Lake README](https://github.com/leanprover/lean4/blob/master/src/lake/README.md)); the community guide suggests `lake +v4.24.0 new my_project math` then `lake update` to make sure a recent enough Lake creates it ([Mathlib project guide](https://leanprover-community.github.io/install/project.html)).
- Then `lake exe cache get` before `lake build`, otherwise Mathlib is rebuilt from scratch, "which can take hours" ([Lake README](https://github.com/leanprover/lean4/blob/master/src/lake/README.md), [Mathlib README](https://github.com/leanprover-community/mathlib4)).
- If the cache misbehaves: `lake clean` or `rm -rf .lake`, then `lake exe cache get` (or `lake exe cache get!`) ([Mathlib README](https://github.com/leanprover-community/mathlib4)).
- Disk and time: "Lean with Mathlib needs about 10 GB of disk and a first download of several minutes"; elsewhere the same page says setup downloads "about 5 to 10 GB" ([Left to Solve join.txt](https://lefttosolve.com/join.txt)).
  Exact numbers for `v4.36.0` on macOS are UNVERIFIED; measure on the demo machine and pre-warm before the event.

Version pinning (recommended `lakefile.toml`, UNVERIFIED as written):

```toml
name = "SciProofs"
defaultTargets = ["SciProofs"]

[[require]]
name = "mathlib"
git = "https://github.com/leanprover-community/mathlib4.git"
rev = "v4.36.0"

[[require]]
name = "repl"
git = "https://github.com/leanprover-community/repl"
rev = "v4.36.0"

[[lean_lib]]
name = "SciProofs"
```

with `lean-toolchain` containing `leanprover/lean4:v4.36.0`.
Rationale: Mathlib `master` is on `v4.37.0-rc1`, the newest stable Mathlib tag is `v4.36.0`, the REPL has matching `v4.36.0` and `v4.37.0-rc1` tags, and Physlib also pins `v4.36.0` ([mathlib lean-toolchain](https://github.com/leanprover-community/mathlib4/blob/master/lean-toolchain), [mathlib tags](https://github.com/leanprover-community/mathlib4/tags), [repl tags](https://github.com/leanprover-community/repl/tags), [physlib lakefile.toml](https://github.com/leanprover-community/physlib/blob/master/lakefile.toml)).
lean-lsp-mcp's README shows this same `[[require]] repl` pattern and says to pick a REPL tag compatible with the toolchain, then `lake build repl` ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp)).

Compiling a single file with parseable output (flags verified in Lean's CLI source, [Shell.lean](https://github.com/leanprover/lean4/blob/master/src/Lean/Shell.lean)):

- `lake env lean --json Problem.lean`: `--json` "report Lean output (e.g., messages) as JSON (one per line)".
- `-E, --error=kind`: "report Lean messages of kind as errors" (for example promote `sorry` warnings).
- `-D name=value`: set an option, for example `-DmaxHeartbeats=400000`.
- `--stdin`: "take input from stdin", useful to avoid temp files.
- `--run <file>`: runs `main` from a file, which is how a standalone Lean script could be executed.
- The exact JSON field set of each message line (`severity`, `pos`, `endPos`, `data`, file name) is UNVERIFIED; check one real output and pin a parser to it.
- Whether the exit code is non-zero exactly when an error message is emitted is UNVERIFIED; Left to Solve does not rely on it and greps the log for `:<line>:<col>: error` instead ([check.sh](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/check.sh)).
- Each `lake env lean` run re-loads all Mathlib `.olean` files for `import Mathlib`; cost per run is UNVERIFIED (expect seconds, plus memory), which is why the REPL is preferable for the inner loop.

Lean REPL ([repl README](https://github.com/leanprover-community/repl)):

- Run with `lake exe repl` inside the REPL repo, or from another project with `lake env ../path/to/repl/.lake/build/bin/repl < commands.in`; when required as a dependency the binary is under `.lake/packages/repl/` (lean-lsp-mcp auto-detects it there) ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp)).
- Protocol: JSON objects on stdin and stdout; "Commands should be separated by blank lines".
- Command mode: `{"cmd": "import Mathlib"}` returns `{"env": 0, ...}`; subsequent `{"cmd": "<theorem text>", "env": 0}` reuse that environment, so `import Mathlib` is paid once per REPL process.
  Imports are only allowed when no `env` is given; backtracking is reusing an older `env` number.
- Responses include `messages` (each with `severity`, `pos`, `endPos`, `data`), `sorries` (each with `goal` and a `proofState` id) and the new `env`.
- File mode: `{"path": "file.lean", "allTactics": true}` returns every tactic with its goals, handy for replaying a finished proof step by step in the UI.
- Tactic mode (experimental): `{"tactic": "intro n", "proofState": 0}` returns `{"proofState": 1, "goals": [...]}`; a completed proof state cannot yet be written back into the original `sorry`.
- Pickling: `{"pickleTo": "x.olean", "env": 7}` / `{"unpickleEnvFrom": "x.olean"}` to snapshot environments.

Node integration plan (UNVERIFIED code shape):

- Spawn one long-lived REPL per worker with `child_process.spawn("lake", ["env", ".lake/packages/repl/.lake/build/bin/repl"], { cwd: leanProjectDir })`.
- Send `{"cmd":"import Mathlib\nimport SciProofs.Audit"}` + blank line, store the returned `env` as the base.
- For every agent attempt send `{"cmd": <proof + guard + "#print_refs thm" + "#print axioms thm">, "env": base}` + blank line, and read stdout until a blank line, then `JSON.parse`.
- Use `sorries[].goal` and tactic mode to stream live goal states to the UI for the "scout/checker" roles.
- Keep a hard timeout and memory cap per command; restart the process on timeout (lean-lsp-mcp defaults to 60 s per command and 16 GiB per REPL, which is a reasonable reference ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp))).
- Do the final, authoritative check with a fresh `lake env lean --json` on the assembled file, not on a REPL env that may contain leftovers from earlier attempts.

## lean-lsp-mcp

What it is: an MCP server that drives the Lean language server through `leanclient`, giving agents diagnostics, goal states, hover info and external search ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp)).

Install ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp)):

1. Install `uv`.
2. Run `lake build` in the Lean project first so the server starts fast.
3. Optional but recommended: install `ripgrep` for `lean_local_search` and `lean_verify` source warnings.
4. Run as `uvx lean-lsp-mcp` (stdio is the default transport; `--transport streamable-http` and `sse` also exist).
5. Claude Code CLI: `claude mcp add lean-lsp uvx lean-lsp-mcp`.

Tools ([tools.md](https://github.com/oOo0oOo/lean-lsp-mcp/blob/main/docs/tools.md)):

- File interaction (LSP): `lean_file_outline`, `lean_diagnostic_messages`, `lean_goal` (goal before/after a line or position), `lean_term_goal`, `lean_hover_info`, `lean_declaration_file`, `lean_references`, `lean_completions`, `lean_run_code` (compile a snippet; reuses the REPL import env when `LEAN_REPL=true`), `lean_multi_attempt` (try several tactics at one position and get goals/diagnostics for each), `lean_code_actions`, `lean_get_widgets`, `lean_get_widget_source`, `lean_profile_proof`, `lean_verify` (axioms used plus a source scan for `unsafe`, `set_option debug.*`, `@[implemented_by]`), `lean_minimal_hypotheses`.
- Local search: `lean_local_search` (ripgrep over the project and dependencies).
- External search: `lean_leansearch` (natural language, leansearch.net), `lean_loogle`, `lean_leanfinder`, `lean_hammer_premise`.
  Most external tools are rate limited to 3 requests per 30 seconds each, which a multi-agent team will hit quickly ([tools.md](https://github.com/oOo0oOo/lean-lsp-mcp/blob/main/docs/tools.md)).
  Mitigation: `--loogle-local` / `LEAN_LOOGLE_LOCAL=true` builds and runs Loogle locally (first Mathlib index "takes a few minutes") ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp)).
- Project: `lean_build` (runs `lake build`, optional `clean` and `fetch_cache`); disable it for agents.

Useful environment variables ([lean-lsp-mcp README](https://github.com/oOo0oOo/lean-lsp-mcp)): `LEAN_PROJECT_PATH`, `LEAN_REPL`, `LEAN_REPL_PATH`, `LEAN_REPL_TIMEOUT`, `LEAN_REPL_MEM_MB`, `LEAN_LOOGLE_LOCAL`, `LEAN_MCP_DISABLED_TOOLS` (for example `lean_build`), `LEAN_MCP_SCRATCH_SLOTS` (parallel scratch documents), `LEAN_LOG_LEVEL`.

Using it from the Claude Agent SDK: pass it in the `mcpServers` option and permit its tools with `allowedTools` using the `mcp__<server>__*` naming convention ([Agent SDK MCP docs](https://code.claude.com/docs/en/agent-sdk/mcp)).
Sketch (UNVERIFIED, TypeScript):

```ts
import { query } from "@anthropic-ai/claude-agent-sdk";

for await (const msg of query({
  prompt: scoutPrompt,
  options: {
    mcpServers: {
      "lean-lsp": {
        command: "uvx",
        args: ["lean-lsp-mcp"],
        env: {
          LEAN_PROJECT_PATH: "/abs/path/to/lean-project",
          LEAN_REPL: "true",
          LEAN_LOOGLE_LOCAL: "true",
          LEAN_MCP_DISABLED_TOOLS: "lean_build",
        },
      },
    },
    allowedTools: ["mcp__lean-lsp__lean_loogle", "mcp__lean-lsp__lean_leansearch",
                   "mcp__lean-lsp__lean_goal", "mcp__lean-lsp__lean_multi_attempt"],
  },
})) { /* stream to UI */ }
```

Role mapping suggestion: scout gets search tools only; helpers get `lean_goal`, `lean_multi_attempt`, `lean_run_code`, `lean_diagnostic_messages`; checker gets `lean_verify`, but the authoritative verdict (including the ban list) must come from the app's own checker, because agents could otherwise claim success.
One shared MCP server process versus one per agent is an open question: the LSP holds open documents per process and `LEAN_MCP_SCRATCH_SLOTS` controls parallel snippets (UNVERIFIED concurrency behaviour).

## Left to Solve rules

Relevant to a later adapter that submits these proofs or reuses the checker ([join.txt](https://lefttosolve.com/join.txt), [open-math-agents](https://github.com/lefttosolve2/open-math-agents)):

- One new file `proofs/<id>.lean` per pull request; it must start with the single import line it was given (extra Mathlib imports allowed below it).
- It must contain exactly one of `theorem OMA.solution : type_of% @<decl> := by ...` or `theorem OMA.disproof : ¬ (type_of% @<decl>) := by ...`; `type_of%` pins the target byte for byte to the upstream statement.
- Allowed commands: `theorem`, `lemma`, `def`, `abbrev`, `structure`, `inductive`, `instance`, `open`, `namespace`, `section`, `end`, `variable`, `universe`, `set_option <name> <number> in` (only `maxHeartbeats`, `maxRecDepth`, `synthInstance.maxHeartbeats`, `synthInstance.maxSize`) and `@[simp]` / `@[local simp]`.
- Forbidden tokens: `sorry`, `admit`, `axiom`, `native_decide`, `decide := true`, `unsafe`, `partial`, `implemented_by`, `extern`, `macro`, `syntax`, `elab`, `notation`, `initialize`, `run_cmd`, `#`-commands, `attribute`, `opaque`, and no double-quote character at all.
- Axiom whitelist: `propext`, `Classical.choice`, `Quot.sound` only; never use the upstream declaration itself (it is `sorry` inside).
- Limits: 30 minutes of checking and about 7 GB of memory.
- Value questions use `def OMA.answer` and `theorem OMA.solution : <placeholder> = OMA.answer → type_of% @<decl>`.
- The checker (`tools/check.sh`) runs `tools/lint.py`, appends a statement guard `example : <statement> := _root_.OMA.solution`, appends `#print axioms` (or the custom `#oma_axioms` audit), compiles with `timeout 1800 lake env lean`, and parses the axiom line ([check.sh](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/check.sh), [oma_audit.lean](https://github.com/lefttosolve2/open-math-agents/blob/main/tools/oma_audit.lean)).
- Teamwork protocol already exists there (subgoal `take`/`done`/`drop`/`dead`, `bundle`, lead assembles), which maps well onto the app's scout/splitter/helpers/checker/lead roles ([join.txt](https://lefttosolve.com/join.txt)).
- Adapter implications for our five problems: our proofs must avoid double quotes and `#` commands in the submitted file, so the `#print_refs` audit must be appended by the harness, never written by agents; and statements would need to exist upstream in `google-deepmind/formal-conjectures` to be submitted at all (our textbook theorems are not open problems, so a Left to Solve submission is only meaningful for different targets).

## Open questions

1. Under the module system, does a non-module root file that does `import Mathlib` see the proof values of imported Mathlib theorems (so a transitive ban check could work), or only their types? UNVERIFIED; test with `#print` on a Mathlib theorem and an `Environment.find?` value check.
2. Exact `lean --json` message schema and exit-code semantics on `v4.36.0`. UNVERIFIED.
3. Cold `import Mathlib` time and RSS in the REPL on the demo Mac, and how many REPL processes fit in memory at once. UNVERIFIED.
4. Exact cache download size and time for Mathlib `v4.36.0` on macOS arm64. UNVERIFIED (Left to Solve says 5 to 10 GB, several minutes).
5. Whether the one-line proofs (problem 1 via `induction` + `simp`/`ring`; problem 3 via `Finset.odd_sum_iff_odd_card_odd` if not banned) make the team story too thin; consider "hard mode" toggles per problem.
6. Whether `simp`, `grind` or `aesop` default sets ever apply a banned lemma implicitly (this would show up in the referenced-constants list and fail the check, which is the desired behaviour, but could surprise agents). UNVERIFIED.
7. Concurrency model for lean-lsp-mcp with several agents (shared server versus one per agent). UNVERIFIED.
8. Whether `lake exe repl` works directly when the REPL is a `[[require]]` dependency, or whether the binary must be invoked by path. UNVERIFIED.
9. All Lean statements and code sketches in this document still need to be compiled once against Mathlib `v4.36.0`.

## Sources

- Mathlib repository: https://github.com/leanprover-community/mathlib4
- Mathlib README: https://github.com/leanprover-community/mathlib4/blob/master/README.md
- Mathlib lean-toolchain: https://github.com/leanprover-community/mathlib4/blob/master/lean-toolchain
- Mathlib tags: https://github.com/leanprover-community/mathlib4/tags
- Pigeonhole.lean: https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/Pigeonhole.lean
- Pigeonhole docs: https://leanprover-community.github.io/mathlib4_docs/Mathlib/Combinatorics/Pigeonhole.html
- DegreeSum.lean: https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Combinatorics/SimpleGraph/DegreeSum.lean
- DegreeSum docs: https://leanprover-community.github.io/mathlib4_docs/Mathlib/Combinatorics/SimpleGraph/DegreeSum.html
- Triangle.lean: https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Triangle.lean
- Triangle docs: https://leanprover-community.github.io/mathlib4_docs/Mathlib/Geometry/Euclidean/Triangle.html
- Unoriented Affine angles: https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Geometry/Euclidean/Angle/Unoriented/Affine.lean
- BigOperators Intervals: https://github.com/leanprover-community/mathlib4/blob/master/Mathlib/Algebra/BigOperators/Intervals.lean
- Intervals docs: https://leanprover-community.github.io/mathlib4_docs/Mathlib/Algebra/BigOperators/Intervals.html
- MeanValue docs: https://leanprover-community.github.io/mathlib4_docs/Mathlib/Analysis/Calculus/MeanValue.html
- Loogle (name and pattern search, JSON API at /json?q=): https://loogle.lean-lang.org/
- Mathlib project setup guide: https://leanprover-community.github.io/install/project.html
- Lean CLI source (flags): https://github.com/leanprover/lean4/blob/master/src/Lean/Shell.lean
- Lean CollectAxioms: https://github.com/leanprover/lean4/blob/master/src/Lean/Util/CollectAxioms.lean
- Lake README: https://github.com/leanprover/lean4/blob/master/src/lake/README.md
- Lean reference, Source Files and Modules: https://lean-lang.org/doc/reference/latest/Source-Files-and-Modules/
- elan: https://github.com/leanprover/elan
- Lean REPL: https://github.com/leanprover-community/repl
- Lean REPL tags: https://github.com/leanprover-community/repl/tags
- Physlib (formerly PhysLean): https://github.com/leanprover-community/physlib
- Physlib FreeParticle: https://github.com/leanprover-community/physlib/blob/master/Physlib/ClassicalMechanics/FreeParticle/Basic.lean
- Physlib lakefile.toml: https://github.com/leanprover-community/physlib/blob/master/lakefile.toml
- lean-lsp-mcp: https://github.com/oOo0oOo/lean-lsp-mcp
- lean-lsp-mcp tools: https://github.com/oOo0oOo/lean-lsp-mcp/blob/main/docs/tools.md
- Claude Agent SDK MCP: https://code.claude.com/docs/en/agent-sdk/mcp
- Left to Solve agent instructions: https://lefttosolve.com/join.txt
- open-math-agents: https://github.com/lefttosolve2/open-math-agents
- open-math-agents check.sh: https://github.com/lefttosolve2/open-math-agents/blob/main/tools/check.sh
- open-math-agents oma_audit.lean: https://github.com/lefttosolve2/open-math-agents/blob/main/tools/oma_audit.lean
