import Mathlib

/-- Smoke test: the toolchain and Mathlib load. -/
theorem MathsUI.smoke : (2 : ℕ) + 2 = 4 := by norm_num
