import type { Problem } from "../problems/catalog";
import styles from "./Category.module.css";

/**
 * Which science problem and which mathematics problem this is, read from the pack.
 * The two are told apart by their leading word and a small glyph as well as by colour.
 */
export function Category({ problem, compact = false }: { readonly problem: Problem; readonly compact?: boolean }) {
  const { science, math } = problem.pack.category;
  return (
    <ul className={styles.category} data-compact={compact}>
      <li data-kind="science">
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <circle cx="6" cy="6" r="4" />
        </svg>
        <span className={styles.kind}>Science</span>
        <span>{compact ? science.field : `${science.field}: ${science.topic}`}</span>
      </li>
      <li data-kind="math">
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M6 1.6 10.4 10H1.6z" />
        </svg>
        <span className={styles.kind}>Maths</span>
        <span>{compact ? math.topic : `${math.area}: ${math.topic}`}</span>
      </li>
    </ul>
  );
}
