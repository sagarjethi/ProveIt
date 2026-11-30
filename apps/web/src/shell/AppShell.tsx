import type { ReactNode } from "react";
import { PROBLEMS, type Problem } from "../problems/catalog";
import { hasVisual } from "../problems/visuals";
import { hrefFor, MODES, type Mode } from "./router";
import styles from "./AppShell.module.css";

export const MODE_NAMES: Record<Mode, string> = {
  explain: "Explain",
  explore: "Explore",
  "break-it": "Break it",
  solve: "Solve",
};

export interface AppShellProps {
  /** The open problem, if any. Without one the shell shows the home view. */
  readonly problem?: Problem;
  readonly mode?: Mode;
  readonly children: ReactNode;
}

/** The app frame: persistent navigation on the left, a status bar on top, the work area in the middle. */
export function AppShell({ problem, mode, children }: AppShellProps) {
  return (
    <div className={styles.shell}>
      <nav className={styles.sidebar} aria-label="Main">
        <a className={styles.brand} href={hrefFor({ page: "gallery" })} aria-current={problem ? undefined : "page"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 3h6v6H3zM3 9h12v6H3zM3 15h18v6H3z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          mathsUI
        </a>

        <div className={styles.group}>
          <h2>Problems</h2>
          <ul>
            {PROBLEMS.map((p) => {
              const ready = hasVisual(p.id);
              const label = (
                <>
                  <span className={styles.dot} data-ready={ready} aria-hidden="true" />
                  <span className={styles.itemText}>{p.narrative.title}</span>
                  {ready ? null : <span className={styles.soon}>Soon</span>}
                </>
              );
              return (
                <li key={p.id}>
                  {ready ? (
                    <a
                      className={styles.item}
                      href={hrefFor({ page: "problem", id: p.id, mode: "explain" })}
                      aria-current={problem?.id === p.id ? "true" : undefined}
                    >
                      {label}
                    </a>
                  ) : (
                    <span className={styles.item} data-disabled="true">
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {problem ? (
          <div className={styles.group}>
            <h2>Steps</h2>
            <ol>
              {MODES.map((m, index) => (
                <li key={m}>
                  <a
                    className={styles.item}
                    href={hrefFor({ page: "problem", id: problem.id, mode: m })}
                    aria-current={m === mode ? "step" : undefined}
                  >
                    <span className={styles.stepNumber} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className={styles.itemText}>{MODE_NAMES[m]}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </nav>

      <header className={styles.topbar}>
        {problem ? (
          <>
            <div className={styles.heading}>
              <h1>{problem.narrative.title}</h1>
              <p>{problem.pack.scienceHook}</p>
            </div>
            <ul className={styles.chips}>
              <li>Level {problem.pack.difficulty} of 5</li>
              <li>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                Lean has not run yet
              </li>
            </ul>
          </>
        ) : (
          <div className={styles.heading}>
            <h1>Problems</h1>
            <p>Science facts that each rest on one theorem</p>
          </div>
        )}
      </header>

      <div className={styles.main}>{children}</div>
    </div>
  );
}
