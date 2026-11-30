import { PROBLEMS } from "../problems/catalog";
import { Category } from "./Category";
import styles from "./Pages.module.css";

/** Checked on 2026-11-30. Tools and teachers this app stands on. */
const GENERAL = [
  {
    heading: "Lean, the proof checker",
    links: [
      { title: "Lean", url: "https://lean-lang.org/", note: "The language and proof checker that decides whether a proof is accepted." },
      { title: "Mathlib documentation", url: "https://leanprover-community.github.io/mathlib4_docs/", note: "The library of already-checked mathematics the proofs build on." },
      { title: "Mathematics in Lean", url: "https://leanprover-community.github.io/mathematics_in_lean/", note: "A free book for learning to write proofs in Lean yourself." },
      { title: "Loogle", url: "https://loogle.lean-lang.org/", note: "Search Mathlib for a lemma by its shape, as the agents do." },
    ],
  },
  {
    heading: "Explanations in the same spirit",
    links: [
      { title: "3Blue1Brown", url: "https://www.3blue1brown.com/", note: "Animated explanations of mathematics, concrete before abstract." },
      { title: "Bartosz Ciechanowski", url: "https://ciechanow.ski/", note: "Long interactive articles where every figure can be dragged." },
      { title: "PhET simulations", url: "https://phet.colorado.edu/", note: "Free science and maths simulations from the University of Colorado." },
    ],
  },
] as const;

export function Resources() {
  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h2>Resources</h2>
        <p>Where each story comes from, where to read more, and the tools behind the proofs. Every link opens in a new tab.</p>
      </header>

      <section>
        <h3>By problem</h3>
        <div className={styles.columns}>
          {PROBLEMS.map((problem) => (
            <article key={problem.id} className={styles.block}>
              <h4>{problem.narrative.title}</h4>
              <Category problem={problem} compact />
              <ul>
                {problem.narrative.resources.map((resource) => (
                  <li key={resource.url}>
                    <a href={resource.url} target="_blank" rel="noreferrer">
                      {resource.title}
                    </a>
                    <span>{resource.note}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {GENERAL.map((group) => (
        <section key={group.heading}>
          <h3>{group.heading}</h3>
          <ul className={styles.plain}>
            {group.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer">
                  {link.title}
                </a>
                <span>{link.note}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
