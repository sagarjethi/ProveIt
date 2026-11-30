import { MODE_NAMES } from "../shell/AppShell";
import { hrefFor, MODES, type Mode } from "../shell/router";
import styles from "./Pages.module.css";

const STEP_DETAIL: Record<Mode, { you: string; why: string }> = {
  explain: {
    you: "Watch a short 3D explanation and drag its timeline back and forth. Turn on Read aloud to hear it.",
    why: "You see the pattern in one concrete case before anyone states a rule.",
  },
  explore: {
    you: "Take the controls: change the numbers, turn the scene, zoom in.",
    why: "You find out what changes and what refuses to change.",
  },
  "break-it": {
    you: "Try to build a case where the claim is false. A counter keeps score.",
    why: "Failing to break something is the most honest way to start believing it.",
  },
  play: {
    you: "Play a short game by dragging things in the scene.",
    why: "You can only win by using the idea, so winning means you have it.",
  },
  solve: {
    you: "Watch a team of AI agents write a proof, piece by piece, with the checker's verdict on every attempt.",
    why: "Examples never cover every case. A checked proof does.",
  },
};

const PIPELINE = [
  { name: "A fact from science", text: "Something you could measure: how a ball falls, how DNA is read, how atoms bond." },
  { name: "A claim in plain words", text: "The general statement, for every case, with each assumption written out." },
  { name: "The same claim in Lean", text: "A precise statement a computer can read. You can compare it with the plain words, phrase by phrase." },
  { name: "A team of AI agents", text: "One scouts for useful lemmas, one splits the problem, helpers prove the pieces, a lead assembles them. Any model vendor can fill a role." },
  { name: "The Lean checker", text: "It accepts the proof or rejects it. Citing the famous theorem directly is banned, so the agents have to do the work." },
  { name: "Proved", text: "The claim now holds for every case, including the ones nobody will ever try." },
] as const;

export function HowItWorks() {
  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h2>How it works</h2>
        <p>
          Two things happen on this site. You come to understand a claim by seeing it, playing with it and trying to
          break it. Then a computer settles it, with a proof that a strict checker has to accept.
        </p>
      </header>

      <section>
        <h3>Your side: five steps on every problem</h3>
        <ol className={styles.steps}>
          {MODES.map((mode, index) => (
            <li key={mode}>
              <span className={styles.number} aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h4>{MODE_NAMES[mode]}</h4>
                <p>{STEP_DETAIL[mode].you}</p>
                <p className={styles.why}>{STEP_DETAIL[mode].why}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3>The computer's side: from a fact to a checked proof</h3>
        <ol className={styles.pipeline}>
          {PIPELINE.map((stage) => (
            <li key={stage.name}>
              <h4>{stage.name}</h4>
              <p>{stage.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3>What a picture can and cannot do</h3>
        <p className={styles.note}>
          Every scene here shows examples. A thousand examples that agree are still only a thousand examples. That is
          why each problem ends with Lean: the pictures are for understanding, and the proof is for certainty.
        </p>
        <a className={styles.primary} href={hrefFor({ page: "gallery" })}>
          Pick a problem
        </a>
      </section>
    </div>
  );
}
