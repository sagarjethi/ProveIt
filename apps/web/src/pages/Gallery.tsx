import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ProblemId } from "@mathsui/core";
import { PROBLEMS, type Problem } from "../problems/catalog";
import { hasVisual } from "../problems/visuals";
import { MODES, hrefFor, type Mode } from "../shell/router";
import styles from "./Gallery.module.css";

/* ------------------------------------------------------------------ */
/* Per-viewer progress (localStorage). Written by the problem page.     */
/* ------------------------------------------------------------------ */

/** Storage key and shape shared with the problem page, which records visits. */
export const PROGRESS_KEY = "mathsui.progress.v1";
export interface ProgressRecord {
  /** Sections the viewer has opened. */
  readonly modes: readonly Mode[];
  /** ISO time of the last visit. */
  readonly lastAt: string;
}
export type Progress = Partial<Record<ProblemId, ProgressRecord>>;

/** Records that the viewer opened `mode` of problem `id`. Safe to call on every section change. */
export function recordVisit(id: ProblemId, mode: Mode): void {
  try {
    const all = readProgress();
    const prev = all[id];
    const modes = prev?.modes.includes(mode) ? prev.modes : [...(prev?.modes ?? []), mode];
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...all, [id]: { modes, lastAt: new Date().toISOString() } }));
  } catch {
    // Storage can be unavailable (private mode, blocked site data); progress is a convenience only.
  }
}

function readProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Progress) : {};
  } catch {
    return {};
  }
}

let cachedRaw: string | null | undefined;
let cachedProgress: Progress = {};
function snapshot(): Progress {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(PROGRESS_KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedProgress = readProgress();
  }
  return cachedProgress;
}

function useProgress(): Progress {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      return () => window.removeEventListener("storage", onChange);
    },
    snapshot,
    () => ({}),
  );
}

/* ------------------------------------------------------------------ */
/* Problem metadata for the gallery                                      */
/* ------------------------------------------------------------------ */

type Field = "Physics" | "Biology" | "Chemistry" | "Astronomy";

const META: Record<ProblemId, { field: Field; math: string }> = {
  "galileo-odd-sum": { field: "Physics", math: "Induction" },
  "codon-pigeonhole": { field: "Biology", math: "Pigeonhole principle" },
  "molecule-handshake": { field: "Chemistry", math: "Graph theory" },
  "parallax-triangle": { field: "Astronomy", math: "Euclidean geometry" },
  "projectile-energy": { field: "Physics", math: "Calculus" },
};

const FIELDS: readonly Field[] = ["Physics", "Biology", "Chemistry", "Astronomy"];

/** Problems whose accepted Lean proof is in the repo. */
const SOLVED = new Set(
  Object.keys(import.meta.glob("../../../../problems/*/Solution.lean")).map((path) => path.split("/").at(-2) as string),
);

const MODE_LABEL: Record<Mode, string> = { explain: "Explain", explore: "Explore", "break-it": "Break it", solve: "Solve" };

/* ------------------------------------------------------------------ */
/* Posters: cheap inline SVG, so this route loads no three.js            */
/* ------------------------------------------------------------------ */

function GalileoPoster() {
  const layers = ["var(--orange)", "var(--sky-blue)", "var(--bluish-green)", "var(--reddish-purple)", "var(--yellow)"];
  const unit = 22;
  const ox = 150;
  const oy = 184;
  return (
    <>
      <line x1="58" y1="24" x2="58" y2="184" stroke="var(--line-strong)" strokeWidth="2" />
      {[0, 1, 4, 9, 16, 25].map((d, i) => {
        const y = 28 + d * 5.8;
        return (
          <g key={d}>
            <line x1="64" x2="74" y1={y} y2={y} stroke="var(--muted)" strokeWidth="1.5" />
            <circle cx="46" cy={y} r={i === 5 ? 7 : 4.5} fill="var(--chalk)" fillOpacity={i === 5 ? 1 : 0.3} />
          </g>
        );
      })}
      {layers.map((color, k) => {
        const size = k + 1;
        const cells: ReactNode[] = [];
        for (let i = 0; i < size; i++) {
          for (let j = 0; j < size; j++) {
            if (i === k || j === k) {
              cells.push(<rect key={`${i}-${j}`} x={ox + i * unit} y={oy - (j + 1) * unit} width={unit - 2} height={unit - 2} rx="3" fill={color} />);
            }
          }
        }
        return <g key={k}>{cells}</g>;
      })}
      <text x="258" y="44" className={styles.posterText} textAnchor="middle">
        1+3+5+7+9 = 5²
      </text>
    </>
  );
}

function CodonPoster() {
  const counts = [4, 2, 2, 2, 2, 4, 2, 3, 2, 6, 1, 2, 4, 2, 6, 6, 4, 4, 1, 2, 3];
  return (
    <>
      {counts.map((n, i) => {
        const col = i % 7;
        const row = Math.floor(i / 7);
        const x = 40 + col * 36;
        const y = 70 + row * 46;
        return (
          <g key={i}>
            <rect x={x - 2} y={y + 30} width="28" height="4" rx="2" fill="var(--line-strong)" />
            <rect x={x + 1} y={y + 12.5} width="22" height="17" rx="2" fill="none" stroke="var(--yellow)" strokeOpacity="0.45" strokeDasharray="2 2" />
            {Array.from({ length: Math.min(n, 6) }, (_, k) => (
              <rect key={k} x={x + 4} y={y + 24.5 - k * 5.5} width="16" height="4.5" rx="1" fill={k >= 3 ? "var(--vermilion)" : "var(--sky-blue)"} />
            ))}
          </g>
        );
      })}
      <text x="160" y="40" className={styles.posterText} textAnchor="middle">
        64 codons → 21 bins
      </text>
    </>
  );
}

function MoleculePoster() {
  const atoms: Array<[number, number, number, string, boolean]> = [
    [150, 100, 15, "var(--muted)", false],
    [205, 92, 14, "var(--vermilion)", false],
    [112, 62, 10, "var(--chalk)", true],
    [108, 136, 10, "var(--chalk)", true],
    [160, 150, 10, "var(--chalk)", true],
    [240, 60, 10, "var(--chalk)", true],
  ];
  const bonds: Array<[number, number]> = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5]];
  return (
    <>
      <path d="M112 62 Q 70 100 108 136" fill="none" stroke="var(--yellow)" strokeWidth="2" strokeDasharray="5 4" />
      <path d="M160 150 Q 230 150 240 60" fill="none" stroke="var(--yellow)" strokeWidth="2" strokeDasharray="5 4" />
      {bonds.map(([a, b]) => {
        const A = atoms[a] as (typeof atoms)[number];
        const B = atoms[b] as (typeof atoms)[number];
        return <line key={`${a}-${b}`} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="var(--chalk)" strokeOpacity="0.7" strokeWidth="4" />;
      })}
      {atoms.map(([x, y, r, fill, odd], i) => (
        <g key={i}>
          {odd ? <circle cx={x} cy={y} r={r + 6} fill="none" stroke="var(--yellow)" strokeWidth="2" /> : null}
          <circle cx={x} cy={y} r={r} fill={fill} />
        </g>
      ))}
      <text x="292" y="176" className={styles.posterText} textAnchor="end">
        odd atoms: 4
      </text>
    </>
  );
}

function ParallaxPoster() {
  const stars = [[30, 30], [80, 18], [290, 28], [270, 120], [40, 150], [300, 170], [220, 22], [130, 26]];
  return (
    <>
      {stars.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.6" fill="var(--chalk)" opacity="0.6" />
      ))}
      <ellipse cx="110" cy="130" rx="70" ry="22" fill="none" stroke="var(--line-strong)" strokeDasharray="4 4" />
      <circle cx="110" cy="130" r="11" fill="var(--yellow)" />
      <circle cx="180" cy="130" r="6" fill="var(--sky-blue)" />
      <circle cx="250" cy="44" r="4" fill="var(--chalk)" />
      <polygon points="110,130 180,130 250,44" fill="var(--sky-blue)" fillOpacity="0.08" stroke="var(--chalk)" strokeWidth="1.5" />
      <path d="M128 130 A18 18 0 0 0 124 121" fill="none" stroke="var(--orange)" strokeWidth="4" />
      <path d="M166 130 A14 14 0 0 1 171 119" fill="none" stroke="var(--bluish-green)" strokeWidth="4" />
      <path d="M243 53 A12 12 0 0 0 240 49" fill="none" stroke="var(--reddish-purple)" strokeWidth="4" />
      <text x="292" y="176" className={styles.posterText} textAnchor="end">
        α + β + γ = 180°
      </text>
    </>
  );
}

function ProjectilePoster() {
  // Points on the same quadratic Bezier as the dashed path, so the ball sits on the curve.
  const points = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const u = 1 - t;
    return [u * u * 40 + 2 * u * t * 135 + t * t * 230, u * u * 160 + 2 * u * t * 30 + t * t * 160] as const;
  });
  return (
    <>
      <path d="M40 160 Q 135 30 230 160" fill="none" stroke="var(--line-strong)" strokeDasharray="4 4" />
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 3 ? 7 : 4} fill="var(--chalk)" opacity={i === 3 ? 1 : 0.4} />
      ))}
      <line x1="248" y1="44" x2="300" y2="44" stroke="var(--chalk)" strokeDasharray="4 3" />
      {[
        [254, 0.25],
        [270, 0.6],
        [286, 0.9],
      ].map(([x, k]) => (
        <g key={x}>
          <rect x={x} y={44 + (1 - (k as number)) * 0} width="12" height={116 * (1 - (k as number))} fill="var(--sky-blue)" />
          <rect x={x} y={44 + 116 * (1 - (k as number))} width="12" height={116 * (k as number)} fill="var(--orange)" />
        </g>
      ))}
      <text x="40" y="36" className={styles.posterText}>
        motion + height = constant
      </text>
    </>
  );
}

const POSTERS: Record<ProblemId, () => ReactNode> = {
  "galileo-odd-sum": GalileoPoster,
  "codon-pigeonhole": CodonPoster,
  "molecule-handshake": MoleculePoster,
  "parallax-triangle": ParallaxPoster,
  "projectile-energy": ProjectilePoster,
};

function Poster({ id }: { id: ProblemId }) {
  const Art = POSTERS[id];
  return (
    <svg className={styles.poster} viewBox="0 0 320 200" role="presentation" aria-hidden="true">
      <rect width="320" height="200" fill="var(--ground)" />
      <Art />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                  */
/* ------------------------------------------------------------------ */

function Difficulty({ level }: { level: number }) {
  return (
    <span className={styles.difficulty} aria-label={`Difficulty ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} data-on={i <= level} />
      ))}
    </span>
  );
}

function Steps({ done }: { done: readonly Mode[] }) {
  return (
    <span className={styles.steps} aria-label={`Visited: ${done.length ? done.map((m) => MODE_LABEL[m]).join(", ") : "nothing yet"}`}>
      {MODES.map((mode) => (
        <span key={mode} data-on={done.includes(mode)} title={MODE_LABEL[mode]} />
      ))}
    </span>
  );
}

function Status({ problem, record }: { problem: Problem; record: ProgressRecord | undefined }) {
  if (SOLVED.has(problem.id)) return <span className={styles.status} data-tone="solved">✓ Proved by Lean</span>;
  if (!hasVisual(problem.id)) return <span className={styles.status} data-tone="soon">◷ Visual coming</span>;
  if (record) return <span className={styles.status} data-tone="started">● In progress</span>;
  return <span className={styles.status}>○ Not started</span>;
}

function nextMode(record: ProgressRecord | undefined): Mode {
  return MODES.find((m) => !record?.modes.includes(m)) ?? "explain";
}

function Card({ problem, record }: { problem: Problem; record: ProgressRecord | undefined }) {
  const meta = META[problem.id];
  const ready = hasVisual(problem.id);
  const href = hrefFor({ page: "problem", id: problem.id, mode: record ? nextMode(record) : "explain" });
  const body = (
    <>
      <Poster id={problem.id} />
      <div className={styles.cardBody}>
        <div className={styles.chips}>
          <span className={styles.chip} data-field={meta.field}>
            {meta.field}
          </span>
          <span className={styles.chip}>{meta.math}</span>
        </div>
        <h3>{problem.narrative.title}</h3>
        <p className={styles.hook}>{problem.pack.scienceHook}</p>
        <div className={styles.cardFoot}>
          <Difficulty level={problem.pack.difficulty} />
          <Steps done={record?.modes ?? []} />
          <Status problem={problem} record={record} />
        </div>
      </div>
    </>
  );
  return ready ? (
    <a className={styles.card} href={href}>
      {body}
    </a>
  ) : (
    <div className={styles.card} data-pending="true">
      {body}
    </div>
  );
}

export function Gallery() {
  const progress = useProgress();
  const [field, setField] = useState<Field | "All">("All");

  const visible = useMemo(() => PROBLEMS.filter((p) => field === "All" || META[p.id].field === field), [field]);
  const last = useMemo(() => {
    const entries = Object.entries(progress) as Array<[ProblemId, ProgressRecord]>;
    entries.sort((a, b) => b[1].lastAt.localeCompare(a[1].lastAt));
    const top = entries[0];
    return top ? { problem: PROBLEMS.find((p) => p.id === top[0]), record: top[1] } : undefined;
  }, [progress]);

  const readyCount = PROBLEMS.filter((p) => hasVisual(p.id)).length;
  const startedCount = PROBLEMS.filter((p) => progress[p.id]).length;

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Math × science, checked by Lean</p>
          <h1>See it. Try to break it. Watch it get proved.</h1>
          <p className={styles.lede}>
            Each problem is a real fact from science resting on one piece of mathematics. Explore it in 3D, hunt for a
            case where it fails, then watch a team of AI agents prove it in Lean.
          </p>
        </div>
        <dl className={styles.stats}>
          <div>
            <dt>Problems</dt>
            <dd>{PROBLEMS.length}</dd>
          </div>
          <div>
            <dt>Visuals ready</dt>
            <dd>
              {readyCount}
              <small>/{PROBLEMS.length}</small>
            </dd>
          </div>
          <div>
            <dt>You started</dt>
            <dd>
              {startedCount}
              <small>/{PROBLEMS.length}</small>
            </dd>
          </div>
          <div>
            <dt>Proved by Lean</dt>
            <dd>
              {SOLVED.size}
              <small>/{PROBLEMS.length}</small>
            </dd>
          </div>
        </dl>
      </header>

      {last?.problem ? (
        <a className={styles.continue} href={hrefFor({ page: "problem", id: last.problem.id, mode: nextMode(last.record) })}>
          <Poster id={last.problem.id} />
          <div>
            <p className={styles.eyebrow}>Continue where you left off</p>
            <h2>{last.problem.narrative.title}</h2>
            <p className={styles.hook}>Next: {MODE_LABEL[nextMode(last.record)]}</p>
          </div>
          <span className={styles.continueCta} aria-hidden="true">
            →
          </span>
        </a>
      ) : null}

      <div className={styles.toolbar}>
        <h2>All problems</h2>
        <div className={styles.filters} role="group" aria-label="Filter by field">
          {(["All", ...FIELDS] as const).map((f) => (
            <button key={f} type="button" aria-pressed={field === f} onClick={() => setField(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.grid}>
        {visible.map((problem) => (
          <Card key={problem.id} problem={problem} record={progress[problem.id]} />
        ))}
      </div>
    </div>
  );
}
