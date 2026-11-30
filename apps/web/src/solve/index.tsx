import { useEffect, useMemo, useRef, useState } from "react";
import { BUILTIN_TEMPLATES, type BoardItemStatus, type RunEvent } from "@mathsui/core";
import type { Problem } from "../problems/catalog";
import demo from "./demo-run.json";
import { elapsedSeconds, replay, type LogLine, type NodeStatus, type RunView } from "./state";
import styles from "./Solve.module.css";

const DEMO = demo as unknown as RunEvent[];
const DEMO_META = DEMO[0]?.type === "run_started" ? DEMO[0].meta : undefined;
const DEMO_PROBLEM = DEMO_META?.problemId;
const SPEEDS = [1, 4, 16] as const;
type Speed = (typeof SPEEDS)[number];

const ROLE_LABEL: Record<string, string> = {
  prover: "Prover",
  scout: "Scout",
  splitter: "Splitter",
  helpers: "Helpers",
  lead: "Lead",
  checker: "Lean check",
  gate: "Human approval",
};

const ROLE_JOB: Record<string, string> = {
  prover: "Explores and submits whole proofs",
  scout: "Finds the Mathlib lemmas the team needs",
  splitter: "Breaks the goal into 2-4 lemmas",
  helpers: "Prove the lemmas in parallel",
  lead: "Assembles the final proof",
  checker: "The Lean kernel decides",
  gate: "A person approves the plan",
};

const STATUS_LABEL: Record<NodeStatus, string> = { waiting: "Waiting", running: "Working", ok: "Done", failed: "Failed" };
const COLUMNS: BoardItemStatus[] = ["open", "taken", "done", "dead"];

/** Plays a recorded event log back with its original rhythm, scaled by `speed`. */
function useReplay(events: readonly RunEvent[]) {
  const [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(4);
  const done = count >= events.length;

  useEffect(() => {
    if (!playing || done) return;
    const prev = events[count - 1];
    const next = events[count];
    const gap = prev && next ? Math.max(0, Date.parse(next.at) - Date.parse(prev.at)) : 300;
    const timer = window.setTimeout(() => setCount((c) => c + 1), Math.min(4000, gap / speed));
    return () => window.clearTimeout(timer);
  }, [playing, done, count, events, speed]);

  const view = useMemo(() => replay(events, count), [events, count]);
  return {
    view,
    count,
    total: events.length,
    playing: playing && !done,
    speed,
    setSpeed,
    toggle: () => (done ? (setCount(0), setPlaying(true)) : setPlaying((p) => !p)),
    restart: () => (setCount(0), setPlaying(true)),
    skipToEnd: () => (setCount(events.length), setPlaying(false)),
  };
}

const money = (usd: number) => `$${usd.toFixed(usd < 1 ? 3 : 2)}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const tokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

function Kpis({ view }: { view: RunView }) {
  const budget = view.meta?.budgetUsd ?? DEMO_META?.budgetUsd ?? 0;
  const status = view.outcome ?? (view.meta ? "running" : "idle");
  return (
    <div className={styles.kpis}>
      <div className={styles.kpi}>
        <span>Status</span>
        <strong className={styles.chip} data-status={status}>
          {status === "solved" ? "✓ Solved" : status === "running" ? "● Running" : status === "idle" ? "Idle" : `✕ ${status.replace("_", " ")}`}
        </strong>
      </div>
      <div className={styles.kpi}>
        <span>Elapsed</span>
        <strong>{clock(elapsedSeconds(view))}</strong>
      </div>
      <div className={styles.kpi}>
        <span>Tokens in / out</span>
        <strong>
          {tokens(view.inputTokens)} / {tokens(view.outputTokens)}
        </strong>
      </div>
      <div className={styles.kpi}>
        <span>Cost</span>
        <strong>
          {money(view.costUsd)} <small>of {money(budget)}</small>
        </strong>
        <div className={styles.meter} aria-hidden="true">
          <div style={{ width: `${budget ? Math.min(100, (view.costUsd / budget) * 100) : 0}%` }} />
        </div>
      </div>
      <div className={styles.kpi}>
        <span>Lean verdict</span>
        <strong className={styles.chip} data-status={view.verdict?.status ?? "idle"}>
          {view.verdict ? `${view.verdict.status === "accepted" ? "✓" : "✕"} ${view.verdict.status}` : "None yet"}
        </strong>
        <small className={styles.sub}>{view.verdicts} check{view.verdicts === 1 ? "" : "s"}</small>
      </div>
    </div>
  );
}

function AgentGraph({ view, templateId }: { view: RunView; templateId: string }) {
  const template = BUILTIN_TEMPLATES.find((t) => t.id === templateId) ?? BUILTIN_TEMPLATES[0];
  if (!template) return null;
  return (
    <section className={styles.panel} aria-label="Agent graph">
      <header className={styles.panelHead}>
        <h3>Agents</h3>
        <span className={styles.muted}>{template.name}</span>
      </header>
      <ol className={styles.graph}>
        {template.nodes.map((node) => {
          const live = view.nodes.get(node.id);
          const status: NodeStatus = live?.status ?? "waiting";
          return (
            <li key={node.id} className={styles.node} data-status={status}>
              <span className={styles.dot} aria-hidden="true" />
              <div>
                <div className={styles.nodeTitle}>
                  {ROLE_LABEL[node.role] ?? node.role}
                  {live && live.visits > 1 ? <span className={styles.badge}>×{live.visits}</span> : null}
                </div>
                <div className={styles.muted}>{ROLE_JOB[node.role]}</div>
                <div className={styles.nodeMeta}>
                  <span>{STATUS_LABEL[status]}</span>
                  {node.role !== "checker" && node.role !== "gate" ? <code>{live?.model ?? node.model}</code> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Board({ view }: { view: RunView }) {
  return (
    <section className={styles.panel} aria-label="Team board">
      <header className={styles.panelHead}>
        <h3>Board</h3>
        <span className={styles.muted}>{view.board.length} subgoals</span>
      </header>
      <div className={styles.kanban}>
        {COLUMNS.map((column) => {
          const items = view.board.filter((item) => item.status === column);
          return (
            <div key={column} className={styles.column}>
              <h4 data-status={column}>
                {column} <span>{items.length}</span>
              </h4>
              {items.map((item) => (
                <article key={item.id} className={styles.card} data-status={column}>
                  <div className={styles.cardHead}>
                    <b>{item.id}</b>
                    {item.owner ? <span className={styles.muted}>{item.owner}</span> : null}
                  </div>
                  <p>{item.title}</p>
                  <pre>{item.status === "done" && item.detail ? item.detail : item.lemma}</pre>
                </article>
              ))}
              {items.length === 0 ? <p className={styles.empty}>Nothing here</p> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Log({ lines }: { lines: readonly LogLine[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  return (
    <section className={styles.panel} aria-label="Activity">
      <header className={styles.panelHead}>
        <h3>Activity</h3>
        <span className={styles.muted}>{lines.length} events</span>
      </header>
      <ol ref={ref} className={styles.log} aria-live="polite">
        {lines.map((line) => (
          <li key={line.seq} data-kind={line.kind}>
            <span className={styles.agent}>{line.agent}</span>
            <span>{line.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function SolveView({ problem }: { readonly problem: Problem }) {
  const player = useReplay(DEMO);
  const { view } = player;
  const isDemoProblem = problem.id === DEMO_PROBLEM;
  const templateId = view.meta?.templateId ?? "team";

  return (
    <div className={styles.solve}>
      <div className={styles.toolbar}>
        <div>
          <h2>Solve with an agent team</h2>
          <p className={styles.muted}>
            {isDemoProblem
              ? "A scripted demo of the Team template on this problem, recorded from the real engine. Live runs with your own models need the local engine server."
              : "Live runs on this problem need the local engine server. Meanwhile, watch a scripted demo of the Team template on Galileo's falling ball."}
          </p>
        </div>
        <div className={styles.controls}>
          <div className={styles.segment} role="group" aria-label="Playback speed">
            {SPEEDS.map((s) => (
              <button key={s} type="button" aria-pressed={player.speed === s} onClick={() => player.setSpeed(s)}>
                {s}×
              </button>
            ))}
          </div>
          <button type="button" className={styles.primary} onClick={player.toggle}>
            {player.playing ? "Pause" : player.count === 0 ? "Watch the run" : player.count >= player.total ? "Replay" : "Resume"}
          </button>
          <button type="button" className={styles.quiet} onClick={player.skipToEnd} disabled={player.count >= player.total}>
            Skip to result
          </button>
        </div>
      </div>

      <div className={styles.progress} aria-hidden="true">
        <div style={{ width: `${(player.count / player.total) * 100}%` }} />
      </div>

      <Kpis view={view} />

      <div className={styles.grid}>
        <AgentGraph view={view} templateId={templateId} />
        <Board view={view} />
        <Log lines={view.log} />
      </div>

      {view.proof ? (
        <section className={styles.panel} aria-label="Accepted proof">
          <header className={styles.panelHead}>
            <h3>Accepted proof</h3>
            <span className={styles.chip} data-status="accepted">
              ✓ Lean kernel
            </span>
          </header>
          <pre className={styles.proof}>{view.proof}</pre>
        </section>
      ) : null}

      <section className={styles.templates} aria-label="Templates">
        {BUILTIN_TEMPLATES.map((t) => (
          <article key={t.id} className={styles.template} data-active={t.id === templateId}>
            <h4>{t.name}</h4>
            <p className={styles.muted}>{t.description}</p>
            <span className={styles.muted}>{t.nodes.length} steps</span>
          </article>
        ))}
      </section>
    </div>
  );
}
