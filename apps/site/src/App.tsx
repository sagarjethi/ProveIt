import { Hero } from "./sections/Hero";
import { ProblemArt } from "./sections/ProblemArt";
import { TryIt } from "./sections/TryIt";
import { Arrow, RollLabel, SectionHead } from "./sections/ui";
import { GALILEO_LINKS, GALILEO_ASSUMPTIONS, PROBLEMS, SOURCE_URL, appLink } from "./lib/content";

const FEATURES = [
  {
    title: "Any AI model",
    text: "Choose the model for each agent in one settings file: Anthropic, OpenAI, or a model running on your own computer.",
    icon: "M14 14h28v28H14zM6 22h8M6 34h8M42 22h8M42 34h8M22 6v8M34 6v8M22 42v8M34 42v8",
  },
  {
    title: "Lean is the judge",
    text: "A proof counts only when the Lean checker accepts every step. No agent can mark its own work as done.",
    icon: "M8 30l12 12L48 14",
  },
  {
    title: "No shortcuts",
    text: "Each problem bans the library facts that already state the answer, so the proof has to do the real work.",
    icon: "M28 6a22 22 0 1 0 0 44a22 22 0 1 0 0-44zM12 12l32 32",
  },
  {
    title: "People stay in charge",
    text: "In review mode, a teacher or reviewer approves the agents' plan before any proving starts.",
    icon: "M28 8a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 48c0-9 7-16 16-16s16 7 16 16",
  },
  {
    title: "Words match the math",
    text: "Every phrase of the claim links to the exact piece of Lean it became, so you can check nothing got weaker.",
    icon: "M8 18h18M8 28h12M8 38h18M34 18h14M38 28h10M34 38h14M26 18l8 0M20 28l18 0M26 38l8 0",
  },
  {
    title: "Runs on your machine",
    text: "The app, the agents and the Lean checker all run locally, and the code is open on GitHub.",
    icon: "M8 12h40v26H8zM20 46h16M28 38v8",
  },
] as const;

const FAQ = [
  {
    q: "Can I trust a proof written by an AI?",
    a: "You don't have to trust the AI. The proof is checked by Lean, a program that accepts a proof only when every single step follows from the last. If one step is missing, it says no.",
  },
  {
    q: "Do I need to know Lean or advanced math?",
    a: "No. The explanation and the sandbox are made for anyone curious. Lean only shows up at the end, and every part of it is linked back to the plain-words claim.",
  },
  {
    q: "Why not just test lots of cases?",
    a: "Tests can find a case where a claim fails, but they can never show it holds for every case, because there are infinitely many. A proof covers all of them at once.",
  },
  {
    q: "Which AI models does it use?",
    a: "Any of them. Each agent role is mapped to a model in one settings file, so you can mix vendors or run a model on your own computer.",
  },
  {
    q: "Is the science part proved too?",
    a: "Lean proves the math the science rests on. The physical assumptions, like no air drag, are listed in plain words next to every claim so you can see exactly what was assumed.",
  },
] as const;

const ROADMAP = [
  {
    when: "Now",
    now: true,
    title: "Run it on your computer",
    text: "Clone the project, pick your models in one settings file, and let the agent team prove the five starter problems with Lean checking every step.",
  },
  {
    when: "Next",
    now: false,
    title: "The ProveIt agent kit",
    text: "A separate download, proveIt-agent, so you can point your own agent at the problems and let it work in a loop until Lean accepts its proof.",
  },
  {
    when: "Later",
    now: false,
    title: "Accounts, submissions and cloud runs",
    text: "Sign in, submit your own problems and agents, and run them in the ProveIt cloud instead of on your own machine.",
  },
] as const;

const STATS = [
  { value: 5, label: "starter problems" },
  { value: 4, label: "sciences covered" },
  { value: 7, label: "agent roles" },
  { value: 1, label: "judge: the Lean checker" },
] as const;

export function App() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <header className="nav" data-animate="navbar" data-section="nav">
        <div className="wrap nav__in">
          <a href="#hero-split" className="logo" aria-label="ProveIt home">
            <svg viewBox="0 0 26 26" aria-hidden="true">
              <rect x="3" y="18" width="5" height="5" fill="var(--orange)" />
              <path d="M3 10h13v13h-5v-8H3z" fill="var(--sky)" />
              <path d="M3 3h20v20h-5V8H3z" fill="var(--green)" />
            </svg>
            ProveIt
          </a>
          <nav className="nav__links" aria-label="Main">
            <a href="#steps">How it works</a>
            <a href="#horizontal">Problems</a>
            <a href="#agents">Your agent</a>
            <a href="#faq">FAQ</a>
          </nav>
          <a href={appLink()} className="btn btn--primary" data-animate="magnetic">
            <RollLabel>Open the app</RollLabel>
          </a>
        </div>
      </header>

      <main id="main">
        <Hero />

        <section className="section" id="statement" data-section="statement">
          <div className="wrap">
            <p className="eyebrow section-eyebrow">Why proofs</p>
            <p className="statement" data-animate="words-scrub">
              Trying a few cases feels like evidence. But a claim about every number has infinitely
              many cases, and no amount of checking ever finishes. A proof covers all of them at
              once, and Lean makes sure the proof has no gaps.
            </p>
          </div>
        </section>

        <section className="section section--alt" id="steps" data-section="steps">
          <div className="wrap">
            <SectionHead eyebrow="How it works" title="One problem," quiet="three steps." />
            <div className="steps">
              <div className="steps__list">
                <div className="step is-active" data-animate="step">
                  <span className="step__n">01 / See it</span>
                  <h3>Watch why it works</h3>
                  <p>
                    A short animated explanation you can scrub like a video, pausing on any idea
                    until it clicks.
                  </p>
                </div>
                <div className="step" data-animate="step">
                  <span className="step__n">02 / Break it</span>
                  <h3>Try to find a case that fails</h3>
                  <p>
                    Change the numbers and hunt for a counterexample. Every case you check holds,
                    and you start to see why checking can never finish.
                  </p>
                </div>
                <div className="step" data-animate="step">
                  <span className="step__n">03 / Prove it</span>
                  <h3>Watch the agents prove it</h3>
                  <p>
                    A team of AI agents writes the proof in Lean while you watch. The Lean checker
                    gives the final yes or no.
                  </p>
                </div>
              </div>
              <div className="steps__sticky">
                <div className="frame window crop" data-animate="reveal">
                  <span className="crop-b"></span>
                  <div className="window__bar">
                    <span className="window__tab is-active" data-animate="window-tab">
                      explain
                    </span>
                    <span className="window__tab" data-animate="window-tab">
                      break-it
                    </span>
                    <span className="window__tab" data-animate="window-tab">
                      prove
                    </span>
                  </div>
                  <div className="window__panes">
                    <div className="pane is-active" data-animate="window-pane">
                      <ExplainPane />
                    </div>
                    <div className="pane" data-animate="window-pane">
                      <TryIt />
                    </div>
                    <div className="pane" data-animate="window-pane">
                      <ProvePane />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className="section"
          id="horizontal"
          data-section="horizontal"
          data-animate="horizontal"
        >
          <div className="wrap">
            <SectionHead
              eyebrow="Problems"
              title="Five facts from science,"
              quiet="each resting on one theorem."
            />
          </div>
          <div className="wrap hscroll" data-animate="horizontal-clip">
            <div className="hscroll__track" data-animate="horizontal-track">
              {PROBLEMS.map((problem, i) => (
                <article key={problem.id} className={`frame hcard tone-${problem.tone}`}>
                  <div className="hcard__art">
                    <ProblemArt id={problem.id} />
                  </div>
                  <span className="mono muted">
                    {String(i + 1).padStart(2, "0")} / {problem.science}
                  </span>
                  <h3 className="h3">{problem.title}</h3>
                  <p className="hcard__claim">{problem.claimPlain}</p>
                  <a
                    className="hcard__link"
                    href={appLink(problem.id)}
                    aria-label={`Open ${problem.title} in the app`}
                  >
                    Open in the app <Arrow />
                  </a>
                </article>
              ))}
            </div>
          </div>
          <div className="wrap">
            <div className="progress">
              <i data-animate="horizontal-progress"></i>
            </div>
          </div>
        </section>

        <section className="section section--alt" id="features" data-section="features">
          <div className="wrap">
            <SectionHead
              eyebrow="The agents"
              title="A team of agents,"
              quiet="and one judge."
              lead="Agents scout, split the goal, prove the pieces and assemble them. None of them decides whether the proof is right."
            />
            <div className="grid3 crop" data-animate="stagger">
              <span className="crop-b"></span>
              {FEATURES.map((feature, i) => (
                <article key={feature.title} className="card" data-hover="spot">
                  <span className="card__idx">{String(i + 1).padStart(2, "0")}</span>
                  <svg
                    className="card__icon"
                    viewBox="0 0 56 56"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d={feature.icon} />
                  </svg>
                  <h3 className="h3">{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="tabs" data-section="tabs">
          <div className="wrap">
            <SectionHead
              eyebrow="One claim, three views"
              title="Same claim,"
              quiet="nothing lost in translation."
              lead="Galileo's law in plain words, as the Lean statement the agents must prove, and with every assumption spelled out."
            />
            <div data-animate="tabs">
              <div className="tabs__list" role="tablist" aria-label="Views of Galileo's law">
                <span className="tabs__ink" aria-hidden="true"></span>
                <button className="tabs__btn" role="tab" aria-selected="true">
                  Plain words
                </button>
                <button className="tabs__btn" role="tab" aria-selected="false">
                  Lean statement
                </button>
                <button className="tabs__btn" role="tab" aria-selected="false">
                  Assumptions
                </button>
              </div>
              <div className="frame crop" data-animate="reveal">
                <span className="crop-b"></span>
                <div className="tabs__panel is-active" role="tabpanel">
                  <p className="claim">
                    {GALILEO_LINKS.map((link, i) => (
                      <span key={link.phrase}>
                        {i === 1 ? ", " : i === 2 ? " gives exactly " : ""}
                        <mark className={`term tone-${link.tone}`}>{link.phrase}</mark>
                      </span>
                    ))}
                    .
                  </p>
                </div>
                <div className="tabs__panel" role="tabpanel">
                  <pre className="code">
                    <span className="k">theorem</span> galileo_odd_sum{" "}
                    <mark className="term tone-sky">{GALILEO_LINKS[0]?.leanTerm}</mark> :{"\n"}
                    {"    "}
                    <mark className="term tone-orange">{GALILEO_LINKS[1]?.leanTerm}</mark> ={" "}
                    <mark className="term tone-green">{GALILEO_LINKS[2]?.leanTerm}</mark>
                    {"\n"}
                    <span className="c">-- each colour is the same idea as in the plain words</span>
                  </pre>
                </div>
                <div className="tabs__panel" role="tabpanel">
                  <ul className="assumptions">
                    {GALILEO_ASSUMPTIONS.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section--tight" id="stats" data-section="stats">
          <div className="wrap">
            <p className="eyebrow section-eyebrow">In numbers</p>
            <div className="stats" data-animate="stagger">
              {STATS.map((stat) => (
                <div key={stat.label} className="stat">
                  <div className="stat__v">
                    <span data-animate="count" data-decimals="0">
                      {stat.value}
                    </span>
                  </div>
                  <div className="stat__l mono">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section section--alt" id="agents" data-section="roadmap">
          <div className="wrap">
            <SectionHead
              eyebrow="Bring your own agent"
              title="Your agent,"
              quiet="our problems."
              lead="ProveIt is built so any agent can take on its problems, on your computer today and in the cloud later."
            />
            <ol className="roadmap" data-animate="stagger">
              {ROADMAP.map((row) => (
                <li key={row.when} className={`roadmap__row${row.now ? " is-now" : ""}`}>
                  <span className="roadmap__when">{row.when}</span>
                  <h3 className="h3">{row.title}</h3>
                  <p className="roadmap__text">{row.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section" id="faq" data-section="faq">
          <div className="wrap">
            <SectionHead eyebrow="FAQ" title="Questions," quiet="answered." />
            <div className="faq" data-animate="faq">
              {FAQ.map((item, i) => (
                <div key={item.q} className={`faq__item${i === 0 ? " is-open" : ""}`}>
                  <button className="faq__q" aria-expanded={i === 0}>
                    {item.q}
                    <span className="faq__icon"></span>
                  </button>
                  <div className="faq__a">
                    <div>
                      <p>{item.a}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section cta" id="cta" data-section="cta" data-animate="cta-grid">
          <div className="cta__grid" aria-hidden="true"></div>
          <div className="wrap cta__in">
            <p className="eyebrow section-eyebrow">Get started</p>
            <h2 className="h2" data-animate="split">
              Pick a problem. <span className="muted">Try to break it.</span>
            </h2>
            <a href={appLink()} className="btn btn--primary" data-animate="magnetic">
              <RollLabel>Open the app</RollLabel>
              <Arrow />
            </a>
          </div>
        </section>
      </main>

      <footer className="footer" id="footer" data-section="footer">
        <div className="wrap">
          <div className="footer__cols">
            <div>
              <p className="lead">See it. Break it. Prove it.</p>
            </div>
            <div>
              <h4 className="eyebrow">Product</h4>
              <ul>
                <li>
                  <a href={appLink()}>Open the app</a>
                </li>
                <li>
                  <a href="#steps">How it works</a>
                </li>
                <li>
                  <a href="#horizontal">Problems</a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="eyebrow">Project</h4>
              <ul>
                <li>
                  <a href={SOURCE_URL}>Source on GitHub</a>
                </li>
                <li>
                  <a href="https://lean-lang.org">Lean 4</a>
                </li>
                <li>
                  <a href="https://leanprover-community.github.io/mathlib4_docs/">Mathlib</a>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer__bar mono">
            <span>ProveIt</span>
            <span>Proofs checked by Lean 4 and Mathlib</span>
          </div>
          <div className="wordmark" data-animate="wordmark" aria-hidden="true">
            ProveIt
          </div>
        </div>
      </footer>
    </>
  );
}

function ExplainPane() {
  const beats = ["Fall", "Odds", "Layers", "Square", "Every n"];
  return (
    <div className="mock">
      <p className="mock__caption">Each new odd number wraps the square in one more L‑shape.</p>
      <div className="mock__layers" aria-hidden="true">
        {[1, 3, 5, 7].map((odd, i) => (
          <span key={odd} className={`mock__chip tone-${["orange", "sky", "green", "yellow"][i]}`}>
            {odd}
          </span>
        ))}
      </div>
      <div className="mock__scrubber" aria-hidden="true">
        <span className="mock__track">
          <span className="mock__head"></span>
        </span>
        <span className="mock__beats">
          {beats.map((beat, i) => (
            <span key={beat} className={i === 2 ? "is-on" : undefined}>
              {beat}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

function ProvePane() {
  const log = [
    ["scout", "found the lemmas the team needs"],
    ["splitter", "split the goal into 2 steps"],
    ["helper 1", "proved step 1"],
    ["helper 2", "proved step 2"],
    ["lead", "joined the steps into one proof"],
  ] as const;
  return (
    <div className="mock mock--log">
      <ol className="log">
        {log.map(([who, what]) => (
          <li key={who}>
            <span className="mono">{who}</span>
            {what}
          </li>
        ))}
      </ol>
      <p className="verdict">
        <span className="verdict__tick" aria-hidden="true">
          ✓
        </span>
        Lean accepted the proof. No gaps.
      </p>
      <p className="mock__note mono">Example run</p>
    </div>
  );
}
