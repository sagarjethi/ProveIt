import { GnomonFigure } from "./sections/GnomonFigure";
import { TryIt } from "./sections/TryIt";
import { PROBLEMS, SOURCE_URL, appLink } from "./lib/content";

const STEPS = [
  {
    name: "See it",
    text: "A short animated explanation you can scrub back and forth, like a video you can pause on any idea.",
  },
  {
    name: "Break it",
    text: "Change the numbers, drag the pieces, and try to find a case where the claim fails. You won't, but you'll see why.",
  },
  {
    name: "Prove it",
    text: "A team of AI agents writes a proof in Lean. You watch them work, and the Lean checker gives the final yes or no.",
  },
] as const;

const TEAM = [
  { role: "Scout", text: "Looks up the facts and tools the team will need." },
  { role: "Splitter", text: "Breaks the claim into a few smaller steps." },
  { role: "Helpers", text: "Prove those steps side by side." },
  { role: "Lead", text: "Joins the steps into one full proof and fixes what breaks." },
] as const;

const AUDIENCES = [
  {
    who: "Curious people and students",
    what: "Watch, play, and finally see why a famous fact is true.",
  },
  {
    who: "Teachers",
    what: "Scrub the explanation in class and approve the agents' plan before they prove.",
  },
  {
    who: "Mathematicians",
    what: "Write the Lean statement, check it says what the words say, and co-edit the proof.",
  },
  {
    who: "Scientists",
    what: "State a law with every assumption out loud, like no air drag, and see what rests on it.",
  },
] as const;

export function App() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <header className="topbar">
        <a className="brand" href="#top" aria-label="ProveIt home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <rect x="6" y="6" width="6" height="6" fill="var(--orange)" />
            <path d="M14 6h6v14H6v-6h8z" fill="var(--sky)" />
            <path d="M22 6h4v20H6v-4h16z" fill="var(--green)" />
          </svg>
          ProveIt
        </a>
        <nav aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#problems">Problems</a>
          <a href="#agents">Agents</a>
        </nav>
        <a className="button button-small" href={appLink()}>
          Open the app
        </a>
      </header>

      <main id="main">
        <section className="hero" id="top">
          <div className="hero-text">
            <h1>
              See it.
              <br />
              Break it.
              <br />
              Prove it.
            </h1>
            <p className="lede">
              ProveIt takes a fact from science, shows you why it works, lets you try to break it,
              and then watches AI agents prove it for good. A computer checks every step of the
              proof, so nobody has to take anyone's word for it.
            </p>
            <div className="actions">
              <a className="button" href={appLink()}>
                Open the app
              </a>
              <a className="button button-quiet" href={SOURCE_URL}>
                View the code
              </a>
            </div>
          </div>
          <GnomonFigure />
        </section>

        <section className="band" aria-labelledby="examples-title">
          <div className="band-text">
            <h2 id="examples-title">Examples convince you. A proof settles it.</h2>
            <p>
              Trying a few cases feels like evidence, but a claim about every number has infinitely
              many cases. Try to break Galileo's law yourself: add up the first n odd numbers and
              compare with n times n.
            </p>
          </div>
          <TryIt />
        </section>

        <section className="section" id="how" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <p className="section-intro">
            Every problem goes through the same three steps, in order.
          </p>
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.name} className="step">
                <span className="step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section" id="problems" aria-labelledby="problems-title">
          <h2 id="problems-title">Five problems to start with</h2>
          <p className="section-intro">
            Each one is a real fact from physics, biology, chemistry or astronomy that rests on a
            single piece of math.
          </p>
          <ul className="problems">
            {PROBLEMS.map((problem) => (
              <li key={problem.id} className={`problem tone-${problem.tone}`}>
                <p className="problem-science">{problem.science}</p>
                <h3>{problem.title}</h3>
                <p className="problem-hook">{problem.scienceHook}</p>
                <p className="problem-claim">{problem.claimPlain}</p>
                <a
                  className="problem-link"
                  href={appLink(problem.id)}
                  aria-label={`Open ${problem.title} in the app`}
                >
                  Open in the app
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="section" id="agents" aria-labelledby="agents-title">
          <h2 id="agents-title">A team of agents, and one judge</h2>
          <p className="section-intro">
            The agents can use any AI model. None of them gets to decide whether the proof is right:
            only the Lean checker does.
          </p>
          <div className="team">
            <ol className="team-flow">
              {TEAM.map((member) => (
                <li key={member.role}>
                  <h3>{member.role}</h3>
                  <p>{member.text}</p>
                </li>
              ))}
            </ol>
            <div className="judge">
              <h3>Lean checker</h3>
              <p>
                Checks every step of the proof. If anything is missing, the proof goes back to the
                lead. Only a checked proof counts as solved.
              </p>
              <pre className="lean" aria-label="Example Lean result">
                <code>
                  <span className="lean-key">theorem</span> galileo_odd_sum (n : ℕ) :{"\n"}
                  {"  "}∑ i ∈ range n, (2 * i + 1) = n * n{"\n"}
                  <span className="lean-ok">✓ checked, no gaps</span>
                </code>
              </pre>
            </div>
          </div>
          <p className="honesty">
            Shortcuts are blocked. An agent can't just quote a library fact that already says the
            answer: each problem bans those, so the proof has to do the real work.
          </p>
        </section>

        <section className="section" aria-labelledby="who-title">
          <h2 id="who-title">Who it's for</h2>
          <dl className="audiences">
            {AUDIENCES.map((a) => (
              <div key={a.who}>
                <dt>{a.who}</dt>
                <dd>{a.what}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="closing" aria-labelledby="closing-title">
          <h2 id="closing-title">Pick a problem and try to break it.</h2>
          <a className="button" href={appLink()}>
            Open the app
          </a>
        </section>
      </main>

      <footer className="footer">
        <p>ProveIt. Proofs are checked by Lean 4 and Mathlib.</p>
        <a href={SOURCE_URL}>Source on GitHub</a>
      </footer>
    </>
  );
}
