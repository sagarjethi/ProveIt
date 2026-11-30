import Lean

/-!
# Proof audit commands used by the verifier

`#audit T` prints two machine-readable info messages:

* `AUDIT_AXIOMS [..]` - every axiom `T` depends on (transitively, via `Lean.collectAxioms`).
* `AUDIT_CONSTANTS [..]` - every constant referenced by `T`, recursing through declarations
  defined in the submission itself (helper lemmas, auxiliary `match`/`proof_n` decls), but not into
  imported library declarations. The verifier compares this list with the problem's ban list.
-/

namespace MathsUI.Audit

open Lean Elab Command

/-- Constants used by `root`, expanding only declarations that are local to the current file. -/
partial def usedConstants (env : Environment) (root : Name) : Array Name := Id.run do
  let mut seen : NameSet := {}
  let mut out : NameSet := {}
  let mut stack : List Name := [root]
  while true do
    match stack with
    | [] => break
    | n :: rest =>
      stack := rest
      if seen.contains n then continue
      seen := seen.insert n
      let some info := env.find? n | continue
      for c in info.getUsedConstantsAsSet do
        out := out.insert c
        -- Local declarations (not from an imported module) are expanded recursively.
        if (env.getModuleIdxFor? c).isNone then
          stack := c :: stack
  return out.toArray.qsort Name.lt

elab "#audit " id:ident : command => do
  let name ← liftCoreM <| realizeGlobalConstNoOverloadWithInfo id
  let axioms ← liftCoreM <| collectAxioms name
  let env ← getEnv
  let consts := usedConstants env name
  let axiomsJson := toJson (axioms.toList.map toString)
  let constsJson := toJson (consts.toList.map toString)
  logInfo m!"AUDIT_AXIOMS {axiomsJson.compress}"
  logInfo m!"AUDIT_CONSTANTS {constsJson.compress}"

end MathsUI.Audit
