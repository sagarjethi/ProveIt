import type { ReactNode } from "react";
import { PROBLEMS, type Problem } from "../problems/catalog";
import { stepsDone, useProgress } from "../problems/progress";
import { hasVisual } from "../problems/visuals";
import { hrefFor, MODES, type Mode } from "./router";
import styles from "./AppShell.module.css";

export const MODE_NAMES: Record<Mode, string> = {
  explain: "Explain",
  explore: "Explore",
  "break-it": "Break it",
  play: "Play",
  solve: "Solve",
};

export interface AppShellProps {
  /** The open problem, if any. Without one the shell shows the home view. */
  readonly problem?: Problem;
  readonly mode?: Mode;
  readonly children: ReactNode;
}

function Tick() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 6.4 5 8.8l4.6-5.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The app frame. The sidebar is a table of contents: Home, then each problem, with the
 * open problem's five steps nested under it. The top bar says where you are and offers
 * the next step, so there is always one obvious thing to do.
 */
export function AppShell({ problem, mode, children }: AppShellProps) {
  const progress = useProgress();
  const index = mode ? MODES.indexOf(mode) : -1;
  const previous = index > 0 ? MODES[index - 1] : undefined;
  const next = index >= 0 ? MODES[index + 1] : undefined;

  return (
    <div className={styles.shell}>
      <nav className={styles.sidebar} aria-label="Main">
        <a className={styles.brand} href={hrefFor({ page: "gallery" })}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 3h6v6H3zM3 9h12v6H3zM3 15h18v6H3z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          mathsUI
        </a>

        <a className={styles.item} href={hrefFor({ page: "gallery" })} aria-current={problem ? undefined : "page"}>
          <svg className={styles.icon} viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 7.2 8 2.5l5.5 4.7V13a.5.5 0 0 1-.5.5H9.8V9.6H6.2v3.9H3a.5.5 0 0 1-.5-.5z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          <span className={styles.itemText}>Home</span>
        </a>

        <div className={styles.group}>
          <h2>Problems</h2>
          <ul>
            {PROBLEMS.map((p) => {
              const ready = hasVisual(p.id);
              const open = problem?.id === p.id;
              const record = progress[p.id];
              const done = stepsDone(record);
              return (
                <li key={p.id}>
                  {ready ? (
                    <a
                      className={styles.item}
                      href={hrefFor({ page: "problem", id: p.id, mode: "explain" })}
                      aria-current={open ? "true" : undefined}
                    >
                      <span className={styles.itemText}>{p.narrative.title}</span>
                      <span className={styles.count} aria-label={`${done} of ${MODES.length} steps opened`}>
                        {done}/{MODES.length}
                      </span>
                    </a>
                  ) : (
                    <span className={styles.item} data-disabled="true">
                      <span className={styles.itemText}>{p.narrative.title}</span>
                      <span className={styles.count}>Soon</span>
                    </span>
                  )}
                  {open ? (
                    <ol className={styles.steps}>
                      {MODES.map((m, i) => {
                        const visited = record?.modes.includes(m) ?? false;
                        return (
                          <li key={m}>
                            <a
                              className={styles.step}
                              href={hrefFor({ page: "problem", id: p.id, mode: m })}
                              aria-current={m === mode ? "step" : undefined}
                            >
                              <span className={styles.stepMark} data-visited={visited}>
                                {visited && m !== mode ? <Tick /> : i + 1}
                              </span>
                              <span className={styles.itemText}>{MODE_NAMES[m]}</span>
                              {visited && m !== mode ? <span className="visually-hidden">(opened)</span> : null}
                            </a>
                          </li>
                        );
                      })}
                    </ol>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <header className={styles.topbar}>
        {problem && mode ? (
          <>
            <div className={styles.heading}>
              <p className={styles.crumb}>
                <a href={hrefFor({ page: "gallery" })}>Problems</a>
                <span aria-hidden="true">/</span>
                {problem.narrative.title}
              </p>
              <h1>
                Step {index + 1} of {MODES.length}: {MODE_NAMES[mode]}
              </h1>
            </div>
            <div className={styles.actions}>
              {problem.proved ? (
                <span className={styles.proved}>
                  <Tick />
                  Proved in Lean
                </span>
              ) : null}
              {previous ? (
                <a className={styles.back} href={hrefFor({ page: "problem", id: problem.id, mode: previous })}>
                  Back
                </a>
              ) : null}
              {next ? (
                <a className={styles.next} href={hrefFor({ page: "problem", id: problem.id, mode: next })}>
                  Next: {MODE_NAMES[next]}
                </a>
              ) : (
                <a className={styles.next} href={hrefFor({ page: "gallery" })}>
                  All problems
                </a>
              )}
            </div>
          </>
        ) : (
          <div className={styles.heading}>
            <h1>Home</h1>
          </div>
        )}
      </header>

      <div className={styles.main}>{children}</div>
    </div>
  );
}
